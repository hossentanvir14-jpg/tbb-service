import { z } from "zod";
import { segmentsText, type Block, type PageNode, type SitePage } from "./site";

export const tagSchema = z.object({category:z.string().trim().min(1,"Category is required").max(200),name:z.string().trim().min(1,"Tag Name is required").max(200),definition:z.string().trim().min(1,"Definition is required").max(10000)}).strict();
export type TagRecord = z.infer<typeof tagSchema>;
export type TagRow = Block[][];
export const tagKey=(tag:TagRecord)=>`${tag.category.normalize("NFC").trim().toLocaleLowerCase()}\u0000${tag.name.normalize("NFC").trim().toLocaleLowerCase()}`;
const cellText=(cell:Block[]|undefined)=>(cell??[]).map(b=>"content" in b?segmentsText(b.content):b.type==="button"?b.label:"").join("\n");
export function readTag(row:TagRow):TagRecord{return {category:cellText(row[0]),name:cellText(row[1]),definition:cellText(row[2])};}
export function tagTable(pages:SitePage[]){
  const pageIndex=pages.findIndex(p=>p.slug==="tag-disposition"&&!p.deleted);
  const page=pages[pageIndex];const nodeIndex=page?.nodes.findIndex(n=>n.kind==="table"&&n.header.slice(0,3).join("|").toLowerCase()==="category|tag name|definition")??-1;
  const node=page?.nodes[nodeIndex];
  return node?.kind==="table"?{pageIndex,nodeIndex,page,rows:node.rows}:null;
}
export function tagRow(tag:TagRecord):TagRow{return [tag.category,tag.name,tag.definition].map(t=>[{type:"p",content:[{t}]}]);}
export function importTags(rows:TagRow[], records:TagRecord[]){
  const next=[...rows];const keys=new Map(next.map((r,i)=>[tagKey(readTag(r)),i]));
  const seen=new Set<string>();let added=0,updated=0,skipped=0;
  for(const input of records){const tag=tagSchema.parse(input);const key=tagKey(tag);
    if(seen.has(key)) throw new Error(`Duplicate tag in import: ${tag.category} / ${tag.name}`);
    seen.add(key);const index=keys.get(key);
    if(index===undefined){keys.set(key,next.length);next.push(tagRow(tag));added++;}
    else{const old=next[index];if(old&&JSON.stringify(readTag(old))===JSON.stringify(tag)){skipped++;}else{next[index]=tagRow(tag);updated++;}}
  }
  return {rows:next,summary:{added,updated,skipped,failed:0}};
}
/** Quoted CSV and spreadsheet-pasted TSV, including multiline cells. */
export function parseDelimited(text:string):string[][]{
  const delimiter=text.split(/\r?\n/,1)[0]?.includes("\t")?"\t":",";
  const out:string[][]=[];let row:string[]=[];let cell="";let quoted=false;
  for(let i=0;i<text.length;i++){const char=text[i];
    if(char==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
    else if(char===delimiter&&!quoted){row.push(cell);cell="";}
    else if((char==="\n"||char==="\r")&&!quoted){if(char==="\r"&&text[i+1]==="\n")i++;row.push(cell);if(row.some(c=>c.trim()))out.push(row);row=[];cell="";}
    else cell+=char;
  }
  if(quoted)throw new Error("An imported cell has an unclosed quote");
  row.push(cell);if(row.some(c=>c.trim()))out.push(row);return out;
}
export function parseTagMatrix(matrix:unknown[][]){
  const [header,...rows]=matrix;const norm=(x:unknown)=>String(x??"").replace(/^\uFEFF/,"").toLowerCase().replace(/[\s_-]+/g,"");
  const headers=(header??[]).map(norm);
  const indexes=[headers.indexOf("category"),headers.indexOf("tagname"),headers.indexOf("definition")];
  if(indexes.some(i=>i<0))throw new Error("Required columns: Category, Tag Name, Definition");
  const records:TagRecord[]=[];const errors:string[]=[];const seen=new Set<string>();
  rows.forEach((r,i)=>{if(!r.some(c=>String(c??"").trim()))return;
    const parsed=tagSchema.safeParse({category:String(r[indexes[0]??-1]??""),name:String(r[indexes[1]??-1]??""),definition:String(r[indexes[2]??-1]??"")});
    if(!parsed.success){errors.push(`Row ${i+2}: ${parsed.error.issues.map(e=>e.message).join(", ")}`);return;}
    const key=tagKey(parsed.data);if(seen.has(key)){errors.push(`Row ${i+2}: duplicate Category / Tag Name`);return;}seen.add(key);records.push(parsed.data);
  });
  if(records.length>2000)errors.push("Import at most 2,000 tags at a time");
  if(!records.length&&!errors.length)errors.push("No tag records found");
  return {records,errors};
}
export function tagCsv(records:TagRecord[]){const quote=(s:string)=>'"'+s.replaceAll('"','""')+'"';return "\uFEFF"+[["Category","Tag Name","Definition"],...records.map(t=>[t.category,t.name,t.definition])].map(row=>row.map(quote).join(",")).join("\r\n");}
export type TagTableNode=Extract<PageNode,{kind:"table"}>;