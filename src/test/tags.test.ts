import {describe,expect,it} from "vitest";
import * as xlsx from "xlsx";
import {importTags,parseDelimited,parseTagMatrix,readTag,tagCsv,tagKey,tagRow,tagSchema,tagTable} from "@/lib/tags";
import {pages} from "@/lib/site";
import {canManageTags,roleDefaults} from "@/lib/access";

const first={category:"Face Cream",name:"Question",definition:"Original definition"};
describe("tag persistence input rules",()=>{
 it("reads all original Category, Tag Name and Definition records without rewriting them",()=>{const table=tagTable(pages);expect(table?.rows.length).toBe(32);expect(table?.rows[0]&&readTag(table.rows[0])).toEqual({category:"Face Cream",name:"Fairness Face Cream Q",definition:"কাস্টমার যখন ফেয়ারনেস ফেইস ক্রিম সম্পর্কে জানতে চায়।"});});
 it("validates all three required fields before saving",()=>{for(const field of ["category","name","definition"] as const)expect(tagSchema.safeParse({...first,[field]:" "}).success).toBe(false);});
 it("detects case-insensitive Category + Tag Name duplicates",()=>{expect(tagKey(first)).toBe(tagKey({...first,category:" face cream ",name:"question"}));});
 it("upserts matching records, inserts new records, and skips unchanged records",()=>{const plan=importTags([tagRow(first),tagRow({...first,name:"Same"})],[{...first,definition:"Updated definition"},{...first,name:"New"},{...first,name:"Same"}]);expect(plan.summary).toEqual({added:1,updated:1,skipped:1,failed:0});expect(plan.rows.length).toBe(3);expect(plan.rows[0]&&readTag(plan.rows[0]).definition).toBe("Updated definition");});
 it("rejects duplicate rows within a batch instead of silently choosing a definition",()=>{expect(()=>importTags([], [first,{...first,definition:"Conflicting"}])).toThrow("Duplicate tag");});
 it("recognizes matching CSV columns regardless of order",()=>{const parsed=parseTagMatrix(parseDelimited('Definition,Tag Name,Category\n"An answer, with comma",Question,Face Cream'));expect(parsed.errors).toEqual([]);expect(parsed.records).toEqual([{category:"Face Cream",name:"Question",definition:"An answer, with comma"}]);});
 it("imports tabular clipboard data and multiline quoted CSV",()=>{expect(parseTagMatrix(parseDelimited('Category\tTag Name\tDefinition\nFace Cream\tQuestion\tAnswer')).records).toEqual([{...first,definition:"Answer"}]);expect(parseDelimited('Category,Tag Name,Definition\nFace Cream,Question,"line 1\nline 2"')[1]?.[2]).toBe("line 1\nline 2");});
 it("prevents confirmation when any row fails validation",()=>{const result=parseTagMatrix([["Category","Tag Name","Definition"],["Face","Q","Answer"],["Face","Empty",""]]);expect(result.errors).toEqual(["Row 3: Definition is required"]);});
 it("rejects files without the required headers",()=>{expect(()=>parseTagMatrix([["Category","Name","Definition"]])).toThrow("Required columns");});
 it("reads XLSX records with reordered columns",()=>{const book=xlsx.utils.book_new();xlsx.utils.book_append_sheet(book,xlsx.utils.aoa_to_sheet([["Tag Name","Definition","Category"],["Question","Answer","Face Cream"]]),"Tags");const read=xlsx.read(xlsx.write(book,{type:"array",bookType:"xlsx"}),{type:"array"});const sheet=read.Sheets["Tags"];if(!sheet)throw new Error("Missing sheet");expect(parseTagMatrix(xlsx.utils.sheet_to_json<unknown[]>(sheet,{header:1})).records).toEqual([{...first,definition:"Answer"}]);});
 it("exports a lossless CSV that can be imported again",()=>{expect(parseTagMatrix(parseDelimited(tagCsv([first]))).records).toEqual([first]);});
});
describe("tag administrator authorization",()=>{
 it("gives Super Admin every tag operation",()=>{for(const action of ["add","edit","delete","import"] as const)expect(canManageTags("super_admin",[],action)).toBe(true);});
 it("keeps Viewers and Editors read-only even with manually supplied permissions",()=>{for(const role of ["viewer","editor",null])expect(canManageTags(role,roleDefaults.super_admin,"delete")).toBe(false);});
 it("requires an Admin's tag editing and publishing permissions",()=>{expect(canManageTags("content_admin",["edit_scripts","publish"])).toBe(true);expect(canManageTags("content_admin",["publish"])).toBe(false);expect(canManageTags("content_admin",["edit_scripts"])).toBe(false);});
 it("requires separate Add and Delete permissions",()=>{expect(canManageTags("content_admin",["edit_scripts","publish"],"add")).toBe(false);expect(canManageTags("content_admin",["edit_scripts","publish"],"delete")).toBe(false);expect(canManageTags("content_admin",["edit_scripts","publish","add_content"],"import")).toBe(true);});
});