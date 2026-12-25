// Explicit input file -> stdout; no writes, network or device access.
import {readFileSync} from 'node:fs';
import {exportGeometryJSON,exportGeometrySVG} from './geometry.mjs';
const [format,filename,...extra]=process.argv.slice(2);
if(extra.length||!filename||!['json','svg'].includes(format)){
  console.error('Usage: node export.mjs json|svg fixture.json'); process.exitCode=2;
}else try{
  const value=JSON.parse(readFileSync(filename,'utf8'));
  process.stdout.write((format==='json'?exportGeometryJSON:exportGeometrySVG)(value));
}catch{console.error('Geometry input refused.');process.exitCode=1;}
