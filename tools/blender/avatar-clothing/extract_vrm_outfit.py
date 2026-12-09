#!/usr/bin/env python3
"""Local-only VRM/GLB garment extraction. Does NOT convert .vroidcustomitem.
Inspect the exported mesh first; select actual node:primitive pairs explicitly.
Never put the resulting restricted assets inside a public repository.
"""
import argparse
import copy
import json
import struct
from pathlib import Path

COMPONENT_BYTES = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
ELEMENTS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
FORMATS = {5120: "b", 5121: "B", 5122: "h", 5123: "H", 5125: "I", 5126: "f"}


class Asset:
    def __init__(self, path):
        raw = Path(path).read_bytes()
        if len(raw) < 20 or struct.unpack_from("<4sII", raw) != (b"glTF", 2, len(raw)):
            raise ValueError("Expected an exported VRM/GLB, not a VRoid custom item")
        n, typ = struct.unpack_from("<II", raw, 12)
        if typ != 0x4E4F534A:
            raise ValueError("Missing JSON")
        self.doc = json.loads(raw[20:20+n])
        size, typ = struct.unpack_from("<II", raw, 20+n)
        if typ != 0x004E4942 or 28+n+size != len(raw):
            raise ValueError("Expected one embedded BIN chunk")
        self.bin = raw[28+n:]
        if len(self.doc.get("buffers", [])) != 1 or any("uri" in x for k in ("buffers", "images") for x in self.doc.get(k, [])):
            raise ValueError("External resources are not supported")

    def rows(self, index):
        a = self.doc["accessors"][index]
        if "sparse" in a:
            raise ValueError("Sparse accessor requires separate validation")
        v = self.doc["bufferViews"][a["bufferView"]]
        size = COMPONENT_BYTES[a["componentType"]] * ELEMENTS[a["type"]]
        stride = v.get("byteStride", size)
        start = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        end = start + (a["count"]-1)*stride + size
        if end > v.get("byteOffset", 0)+v["byteLength"] or end > len(self.bin) or stride < size:
            raise ValueError("Accessor exceeds its buffer view")
        return [self.bin[start+i*stride:start+i*stride+size] for i in range(a["count"])]

    def values(self, index):
        a = self.doc["accessors"][index]
        fmt = "<" + FORMATS[a["componentType"]]*ELEMENTS[a["type"]]
        return [struct.unpack(fmt, x) for x in self.rows(index)]

    def catalog(self):
        for i, node in enumerate(self.doc["nodes"]):
            if "mesh" not in node:
                continue
            for j, p in enumerate(self.doc["meshes"][node["mesh"]]["primitives"]):
                yield {"selector": f"{i}:{j}", "node": node.get("name"), "material": self.doc["materials"][p["material"]].get("name"), "triangles": self.doc["accessors"][p["indices"]]["count"]//3, "skin": node.get("skin")}


def bone_map(asset, skin):
    d = asset.doc
    s = d["skins"][skin]
    matrices = asset.values(s["inverseBindMatrices"])
    names = [d["nodes"][j]["name"] for j in s["joints"]]
    if len(set(names)) != len(names) or len(names) != len(matrices):
        raise ValueError("Ambiguous skin joints")
    return dict(zip(names, matrices))


def compare_skin(source, skin, reference):
    ref = {}
    for i in range(len(reference.doc["skins"])):
        ref.update(bone_map(reference, i))
    current = bone_map(source, skin)
    unknown = sorted(set(current) - set(ref))
    differing = [name for name in current.keys() & ref.keys() if max(abs(a-b) for a,b in zip(current[name], ref[name])) > 0.0001]
    if differing:
        raise ValueError("Different rest bind matrices: " + ", ".join(sorted(differing)))
    return {"matched": len(current)-len(unknown), "additionalBones": unknown}


def extract(source, reference, selectors, output):
    d = source.doc
    selected = {}
    for token in selectors:
        ni, pi = map(int, token.split(":"))
        if ni < 0 or pi < 0:
            raise ValueError("Invalid selector")
        n = d["nodes"][ni]
        p = d["meshes"][n["mesh"]]["primitives"][pi]
        name = d["materials"][p["material"]].get("name", "")
        if not name or any(x in name.upper() for x in ("_SKIN", "_FACE", "_EYE")):
            raise ValueError("Body and facial materials may not be extracted")
        if "skin" not in n or p.get("mode", 4) != 4 or "indices" not in p or p.get("extensions"):
            raise ValueError("Expected indexed skinned triangles")
        selected.setdefault(ni, set()).add(pi)
    if not selected:
        raise ValueError("Select at least one real garment primitive")
    skin_ids = sorted({d["nodes"][ni]["skin"] for ni in selected})
    reports = {s: compare_skin(source, s, reference) for s in skin_ids}
    out = {"asset":{"version":"2.0","generator":"Local garment primitive extraction"}, "scenes":[{"nodes":[]}], "scene":0, "nodes":[], "meshes":[], "skins":[], "accessors":[], "bufferViews":[], "buffers":[{}], "materials":[], "textures":[], "images":[], "samplers":[]}
    blob = bytearray()
    def view(data, target=None):
        blob.extend(b"\0"*((-len(blob))%4))
        v={"buffer":0,"byteOffset":len(blob),"byteLength":len(data)}
        if target: v["target"]=target
        out["bufferViews"].append(v)
        blob.extend(data)
        return len(out["bufferViews"])-1
    def accessor(old, subset=None, target=None):
        a=copy.deepcopy(d["accessors"][old])
        if "extensions" in a: raise ValueError("Unknown accessor extension")
        rows=source.rows(old)
        if subset is not None: rows=[rows[i] for i in subset]
        a.pop("byteOffset",None); a["bufferView"]=view(b"".join(rows),target); a["count"]=len(rows)
        if "min" in a or "max" in a:
            vals=[struct.unpack("<"+FORMATS[a["componentType"]]*ELEMENTS[a["type"]],r) for r in rows]
            a["min"]=[min(c) for c in zip(*vals)]; a["max"]=[max(c) for c in zip(*vals)]
        out["accessors"].append(a)
        return len(out["accessors"])-1
    remaps={k:{} for k in ("materials","textures","images","samplers")}
    def copy_resource(kind,i):
        cache=remaps[kind]
        if i in cache: return cache[i]
        obj=copy.deepcopy(d[kind][i])
        if kind=="images":
            v=d["bufferViews"][obj["bufferView"]]
            start=v.get("byteOffset",0)
            obj["bufferView"]=view(source.bin[start:start+v["byteLength"]])
        elif kind=="textures":
            if obj.get("extensions"): raise ValueError("Unsupported texture extension")
            obj["source"]=copy_resource("images",obj["source"])
            if "sampler" in obj: obj["sampler"]=copy_resource("samplers",obj["sampler"])
        elif kind=="materials":
            def walk(x):
                if isinstance(x,dict):
                    for k,val in x.items():
                        if k.lower().endswith("texture") and isinstance(val,dict) and "index" in val:
                            val["index"]=copy_resource("textures",val["index"])
                        else: walk(val)
                elif isinstance(x,list):
                    for val in x: walk(val)
            walk(obj)
            allowed={"KHR_materials_unlit","VRMC_materials_mtoon"}
            if set(obj.get("extensions",{}))-allowed: raise ValueError("Unsupported material extension")
        cache[i]=len(out[kind]);out[kind].append(obj)
        return cache[i]
    # Retain only selected mesh nodes, their skeleton and ancestors; never unrelated mesh data.
    parents={c:i for i,n in enumerate(d["nodes"]) for c in n.get("children",[])}
    keep=set(selected)
    for si in skin_ids:
        s=d["skins"][si];keep.update(s["joints"])
        if "skeleton" in s: keep.add(s["skeleton"])
    for i in list(keep):
        while i in parents: i=parents[i];keep.add(i)
    mapping={old:new for new,old in enumerate(sorted(keep))}
    for old in sorted(keep):
        n=copy.deepcopy(d["nodes"][old])
        for k in ("mesh","skin","camera","extensions","extras","weights"): n.pop(k,None)
        if "children" in n: n["children"]=[mapping[c] for c in n["children"] if c in keep]
        if not n.get("children"): n.pop("children",None)
        out["nodes"].append(n)
        if old not in parents:out["scenes"][0]["nodes"].append(mapping[old])
    skin_map={}
    for old in skin_ids:
        s=copy.deepcopy(d["skins"][old]);s["joints"]=[mapping[j] for j in s["joints"]]
        if "skeleton" in s:s["skeleton"]=mapping[s["skeleton"]]
        s["inverseBindMatrices"]=accessor(s["inverseBindMatrices"])
        skin_map[old]=len(out["skins"]);out["skins"].append(s)
    for ni, prim_ids in selected.items():
        n=d["nodes"][ni]; m=d["meshes"][n["mesh"]]; ps=[]
        for pi in sorted(prim_ids):
            p=m["primitives"][pi]; indices=[v[0] for v in source.values(p["indices"])]
            if not indices or len(indices)%3:raise ValueError("Invalid triangle index count")
            used=sorted(set(indices)); local={k:i for i,k in enumerate(used)}
            attrs={k:accessor(v,used,34962) for k,v in p["attributes"].items()}
            if not {"POSITION","JOINTS_0","WEIGHTS_0"} <= attrs.keys():raise ValueError("Missing skin weights")
            ix=struct.pack("<"+"I"*len(indices),*(local[i] for i in indices))
            out["accessors"].append({"bufferView":view(ix,34963),"componentType":5125,"count":len(indices),"type":"SCALAR","min":[0],"max":[len(used)-1]})
            q={"attributes":attrs,"indices":len(out["accessors"])-1,"material":copy_resource("materials",p["material"])}
            if "targets" in p:q["targets"]=[{k:accessor(v,used,34962) for k,v in t.items()} for t in p["targets"]]
            ps.append(q)
        mesh={"name":m.get("name","Garment"),"primitives":ps}
        if "weights" in m:mesh["weights"]=m["weights"]
        if "targetNames" in m.get("extras",{}):mesh["extras"]={"targetNames":m["extras"]["targetNames"]}
        out["nodes"][mapping[ni]].update(mesh=len(out["meshes"]),skin=skin_map[n["skin"]])
        out["meshes"].append(mesh)
    # Existing rendering architecture reads glTF fallback materials; keep original MToon data too.
    out["extensionsUsed"]=[e for e in d.get("extensionsUsed",[]) if e in {"KHR_materials_unlit","KHR_texture_transform","VRMC_materials_mtoon"}]
    blob.extend(b"\0"*((-len(blob))%4));out["buffers"][0]["byteLength"]=len(blob)
    data=json.dumps(out,separators=(",",":"),ensure_ascii=False).encode();data+=b" "*((-len(data))%4)
    result=struct.pack("<4sIII",b"glTF",2,28+len(data)+len(blob),len(data))+struct.pack("<I",0x4E4F534A)+data+struct.pack("<II",len(blob),0x004E4942)+blob
    output=Path(output)
    if output.resolve().is_relative_to(Path(__file__).resolve().parents[3]):
        raise ValueError("Private output must be outside the project repository")
    with output.open("xb") as f: f.write(result)
    return {"selected":sorted(selectors),"rig":reports,"triangles":sum(out["accessors"][p["indices"]]["count"]//3 for m in out["meshes"] for p in m["primitives"]),"status":"geometry extracted; visual, mask and animation validation still required"}


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("source");ap.add_argument("--reference");ap.add_argument("--select",nargs="+");ap.add_argument("--output")
    a=ap.parse_args();asset=Asset(a.source)
    if not a.select: print(json.dumps(list(asset.catalog()),ensure_ascii=False,indent=2));return
    if not a.reference or not a.output:ap.error("--reference and --output are required to extract")
    print(json.dumps(extract(asset,Asset(a.reference),a.select,a.output),ensure_ascii=False,indent=2))

if __name__=="__main__":main()
