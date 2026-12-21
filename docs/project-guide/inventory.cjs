const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ts = require('../../frontend/node_modules/typescript');
const root = path.resolve(__dirname, '../..');
const rel = p => path.relative(root, p).replaceAll('\\', '/');
const walk = p => fs.readdirSync(p, {withFileTypes:true}).flatMap(e => e.isDirectory() ? walk(path.join(p,e.name)) : [path.join(p,e.name)]);
const files = ['backend/src','frontend/src','backend/scripts','frontend/scripts','hardware'].flatMap(p=>walk(path.join(root,p))).filter(p=>/\.(?:js|cjs|ts|tsx|ino)$/.test(p));
files.push(path.join(root,'backend/server.js'),path.join(root,'frontend/App.tsx'));
const records=[];
for(const file of files){
 const source=fs.readFileSync(file,'utf8');
 const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,file.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.JS);
 const entry={path:rel(file),lines:source.split('\n').length,sha256:crypto.createHash('sha256').update(source).digest('hex'),routes:[],functions:[],tests:[],tables:[],columns:[],imports:[]};
 const line=n=>ast.getLineAndCharacterOfPosition(n.getStart(ast)).line+1;
 const literals=n=>ts.isStringLiteral(n)?[n.text]:ts.isArrayLiteralExpression(n)?n.elements.filter(ts.isStringLiteral).map(x=>x.text):[];
 function visit(n){
  if(ts.isFunctionDeclaration(n)&&n.name)entry.functions.push({name:n.name.text,line:line(n)});
  if(ts.isVariableDeclaration(n)&&n.initializer&&(ts.isArrowFunction(n.initializer)||ts.isFunctionExpression(n.initializer)))entry.functions.push({name:n.name.getText(ast),line:line(n)});
  if(ts.isImportDeclaration(n)&&ts.isStringLiteral(n.moduleSpecifier))entry.imports.push(n.moduleSpecifier.text);
  if(ts.isCallExpression(n)){
   if(n.expression.getText(ast)==='require'&&n.arguments[0]&&ts.isStringLiteral(n.arguments[0]))entry.imports.push(n.arguments[0].text);
   if(ts.isPropertyAccessExpression(n.expression)){
    const receiver=n.expression.expression.getText(ast),method=n.expression.name.text;
    if(['router','app'].includes(receiver)&&['get','post','put','patch','delete','use'].includes(method)){
     const routes=literals(n.arguments[0]||{});
     if(routes.length)entry.routes.push({method:method.toUpperCase(),paths:routes,line:line(n),handler:n.arguments.slice(1).map(a=>a.getText(ast).replace(/\s+/g,' ').slice(0,350)).join(', ')});
    }
    if(['createTable','createTableIfNotExists','alterTable','table'].includes(method)&&n.arguments[0]&&ts.isStringLiteral(n.arguments[0]))entry.tables.push({operation:method,name:n.arguments[0].text,line:line(n)});
    if(['t','table'].includes(receiver)&&n.arguments[0]&&ts.isStringLiteral(n.arguments[0]))entry.columns.push({name:n.arguments[0].text,type:method,line:line(n)});
   }
   const call=n.expression.getText(ast);
   if(['test','it','describe'].includes(call)&&n.arguments[0]&&ts.isStringLiteral(n.arguments[0]))entry.tests.push({name:n.arguments[0].text,line:line(n),kind:call});
  }
  ts.forEachChild(n,visit);
 }
 visit(ast);records.push(entry);
}
records.sort((a,b)=>a.path.localeCompare(b.path));
fs.writeFileSync(path.join(__dirname,'source-inventory.json'),JSON.stringify({date:'2026-12-12',files:records},null,2));
console.log(JSON.stringify({files:records.length,routes:records.reduce((n,f)=>n+f.routes.filter(r=>r.method!=='USE').length,0),functions:records.reduce((n,f)=>n+f.functions.length,0),tests:records.reduce((n,f)=>n+f.tests.length,0),migrations:records.filter(f=>f.path.includes('/migrations/')).length}));
