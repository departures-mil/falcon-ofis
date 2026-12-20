#!/usr/bin/env python3
"""Apply internet attachment schema/services to Android and card UI to both bundles."""
from pathlib import Path
import re,sys
ROOT=Path(__file__).resolve().parent.parent

def one(s,a,b):
    if s.count(a)!=1: raise ValueError(f'expected one {a[:100]!r}: {s.count(a)}')
    return s.replace(a,b,1)

def service(s):
    if "name: 'internet-attachments'" in s: return s
    schema=(ROOT/'electron/schema.js').read_text()
    name=schema.index("name: 'internet-attachments'")
    m=schema[schema.rindex('migrations.push({',0,name):schema.index('\n});',name)+4]
    anchor=re.search(r"migrations\.push\(\{\n  version: 35,\n  name: 'invoice-shamcash-receipt',[\s\S]*?\n\}\);",s)[0]
    s=one(s,anchor,anchor+'\n\n'+m)
    code=(ROOT/'electron/services.js').read_text()
    a='  function saveInternetFile('; b='  // ---------- v1.26:'
    start=s.index('  function deleteInternet({'); end=s.index(b,start)
    s=s[:start]+code[code.index(a):code.index(b,code.index(a))]+s[end:]
    s=one(s,'saveInternet, setInternetReach, payInternet, deleteInternetPayment, deleteInternet,','saveInternet, setInternetReach, payInternet, deleteInternetPayment, deleteInternet, saveInternetFile, deleteInternetFile,')
    s=one(s,"deleteInternet: 'internet_services',","deleteInternet: 'internet_services', deleteInternetFile: 'internet_files',")
    s=one(s,"note_files: 'file_path' };","note_files: 'file_path', internet_files: 'file_path' };")
    return one(s,"['note_files', 'file_path']];","['note_files', 'file_path'], ['internet_files', 'file_path']];")

def ui(s):
    if 'FalconInternetFilePanel' in s: return s
    s=one(s,'SELECT * FROM internet_services ORDER BY provider COLLATE NOCASE',"SELECT internet_services.*, (SELECT json_group_array(json_object('id',id,'file_path',file_path,'original_name',original_name,'mime_type',mime_type,'due_date',due_date,'paid',paid,'note',note)) FROM internet_files WHERE service_id=internet_services.id) AS attachments FROM internet_services ORDER BY provider COLLATE NOCASE")
    card=re.search(r'function \w+\(\{s:e,payments:t,onEdit:n,onPay:r,onDelete:i,onDeletePayment:a,onQr:o\}\)\{let\{t:s\}=\w+\(\),c=\w+\(e\);return\(0,(\w+)\.jsxs\)',s)
    jsx=card[1]
    page=re.search(r'\{run:t,confirm:n\}=(\w+)\(\),r=\w+\(\(\)=>\w+\(`SELECT internet_services',s)
    ctx=page[1]
    react=re.search(r'\[a,o\]=\(0,([\w$]+)\.useState\)\(null\)',s[page.start():page.start()+1500])[1]
    pos=card.start()
    panel=f'function FalconInternetFilePanel({{row}}){{const {{run,confirm}}={ctx}();return window.FalconInternetFiles.panel({react},row,run,confirm)}}\n'
    s=s[:pos]+panel+s[pos:]
    anchor=f't.length>0&&(0,{jsx}.jsxs)(`div`,{{className:`net-payments`'
    start=s.index(card[0],pos); end=s.index('function ',start+len(card[0])); return s[:start]+one(s[start:end],anchor,f'(0,{jsx}.jsx)(FalconInternetFilePanel,{{row:e}}),'+anchor)+s[end:]

if __name__=='__main__':
    for name in sys.argv[2:]:
        p=Path(name); p.write_text({'service':service,'ui':ui}[sys.argv[1]](p.read_text()),encoding='utf8')
