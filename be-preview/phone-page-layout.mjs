// The shell is always the full-screen surface. Only legacy text/form pages opt
// into the historical content gutter. New apps default to a self-managed canvas.
const contentRoutes=new Set([
 'login','error','settings','presets','cards','masks','individual','research',
 'researchdetail','dia','persona','corpus','usage','beautify','game','worldbook',
 'diary','inspectphone','schedule','offline','offlinejournal','health','cognitivehub',
]);
export function pageLayoutFor(view){return contentRoutes.has(view)?'content':'canvas'}
export function applyPageLayout(shell,view){shell.dataset.bePageLayout=pageLayoutFor(view)}
