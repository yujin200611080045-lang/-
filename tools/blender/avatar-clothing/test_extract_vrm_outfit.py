"""Regression test with privately supplied actual VRM/GLB assets.
Usage: python test_extract_vrm_outfit.py BASE_VRM FITTED_GARMENT_GLB
"""
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from extract_vrm_outfit import Asset, extract, bone_map

def check(source, reference, selector, target):
    report=extract(source, reference, [selector], target)
    result=Asset(target)
    ni, pi=map(int,selector.split(":"))
    node=source.doc["nodes"][ni]
    orig=source.doc["meshes"][node["mesh"]]["primitives"][pi]
    new=result.doc["meshes"][0]["primitives"][0]
    src_indices=[v[0] for v in source.values(orig["indices"])]
    dst_indices=[v[0] for v in result.values(new["indices"])]
    assert len(src_indices)==len(dst_indices)==report["triangles"]*3
    for key,index in orig["attributes"].items():
        a=source.rows(index); b=result.rows(new["attributes"][key])
        assert len(b)==len(set(src_indices))
        assert all(a[i]==b[j] for i,j in zip(src_indices,dst_indices)),key
    for i,t in enumerate(orig.get("targets",[])):
        for k,index in t.items():
            a=source.rows(index);b=result.rows(new["targets"][i][k])
            assert all(a[x]==b[y] for x,y in zip(src_indices,dst_indices))
    assert bone_map(source,node["skin"])==bone_map(result,0)
    assert len(result.doc["meshes"])==1 and len(result.doc["materials"])==1
    assert "VRMC_vrm" not in result.doc.get("extensions",{})
    print(f'PASS {report["triangles"]} triangles, {len(set(src_indices))} vertices, exact attribute and bind bytes')

if __name__=="__main__":
    base,pig=map(Asset,sys.argv[1:])
    with TemporaryDirectory() as folder:
        folder=Path(folder)
        check(base,base,"60:1",folder/"test1.glb")
        check(pig,base,"59:0",folder/"test2.glb")
        try: extract(base,base,["60:0"],folder/"rejected.glb")
        except ValueError: pass
        else: raise AssertionError("Body extraction was not rejected")
        assert not (folder/"rejected.glb").exists()
        print("PASS restricted body material rejection")
