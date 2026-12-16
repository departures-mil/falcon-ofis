"""Apply the shared person-merge action and UI to Falcon Ofis bundles."""
import re
import sys
from pathlib import Path


def once(text, old, new):
    if text.count(old) != 1:
        raise ValueError('Expected one anchor: ' + old[:100])
    return text.replace(old, new, 1)


def between(text, start, end):
    pos = text.index(start)
    return text[pos:text.index(end, pos + len(start))]


def service(text, desktop):
    if 'function mergePeople(' in text:
        return text
    for start, end in (
        ('  function resolvePerson(', '  // v1.42: birden fazla kişi.'),
        ('  function cleanContacts(', '  // ---------- Kasa ----------'),
        ('  function scPerson(', '  const scOther'),
    ):
        text = once(text, between(text, start, end), between(desktop, start, end))
    for start, end in (
        ("    deletePerson: 'people',", ' deleteShamPayee:'),
        ('    savePerson, deletePerson,', '\n'),
        ('    } else if (/^delete/.test(name)', '      const batch ='),
    ):
        text = once(text, between(text, start, end), between(desktop, start, end) if 'else if' not in start
                    else between(desktop, "    } else if (name === 'mergePeople'", end))
    return text


def quick_access(text):
    if 'function FalconPersonMergeShortcut(' in text:
        return text
    row = re.search(r'return\(0,(\w+)\.jsxs\)\(`tr`,\{children:\[\(0,\w+\.jsxs\)\(`td`,\{children:\[\(0,\w+\.jsx\)\(`strong`,\{children:n.name\}\),FalconPersonAliases\(n.contacts\)', text)
    if not row:
        raise ValueError('Person row missing')
    jsx = row[1]
    text = once(text, row[0], row[0].replace('{children:[', '{onContextMenu:event=>{event.preventDefault();setMergeOpen(n.id)},children:[', 1))
    details = re.search(r'\(0,' + jsx + r'\.jsx\)\(`button`,\{className:`icon-btn tiny`,title:e\(`common.details`\),onClick:\(\)=>c\(n\),children:', text)
    if not details:
        raise ValueError('Person actions missing')
    text = once(text, details[0], f'{jsx}.jsx(FalconPersonMergeShortcut,{{onClick:()=>setMergeOpen(n.id)}}),' + details[0])
    shortcut = f'''
function FalconPersonMergeShortcut({{onClick}}) {{
  const label = FalconPeopleMergeCopy().title;
  return {jsx}.jsx('button',{{type:'button',className:'icon-btn tiny',title:label,'aria-label':label,onClick,children:'⇄'}});
}}
'''
    text = once(text, 'function FalconPeopleMerge({run,onClose}) {',
                shortcut + 'function FalconPeopleMerge({run,onClose,initialPerson}) {')
    text = once(text, '{run:t,onClose:()=>setMergeOpen(false)}', '{run:t,onClose:()=>setMergeOpen(false),initialPerson:mergeOpen===true?null:mergeOpen}')
    keep = re.search(r"const \[keep,setKeep\] = \w+\.useState\(''\);", text)
    if not keep:
        raise ValueError('Selected person state missing')
    text = once(text, keep[0], keep[0].replace("''", "initialPerson == null ? '' : String(initialPerson)", 1))
    text = once(text, 'function picker(label,value,change,exclude) {', 'function picker(label,value,change,exclude,expanded) {')
    anchor = "{value,onChange:event=>{change(event.target.value);setError('');},children:["
    text = once(text, anchor, "{value,size:expanded ? Math.min(7,Math.max(3,rows.length+1)) : undefined,"
                "style:expanded ? {height:'auto',backgroundImage:'none',paddingInline:'8px'} : undefined,"
                "onChange:event=>{change(event.target.value);setError('');},children:[")
    return once(text, 'picker(copy.other,other,setOther,keep)', 'picker(copy.other,other,setOther,keep,initialPerson != null)')


def ui(text):
    if 'function FalconPeopleMerge(' in text:
        return quick_access(text)
    start = re.search(r'function \w+\(\)\{let\{t:e\}=\w+\(\),\{run:t,confirm:n\}=\w+\(\),\[r,i\]=\(0,(\w+)\.useState\)\(``\),\[a,o\]=[^\n]{0,250}?SELECT \* FROM people', text)
    if not start:
        raise ValueError('People view missing')
    end = re.search(r'function \w+\(\{person:e,onClose:t\}\)\{[^\n]+?return\(0,(\w+)\.jsxs\)\((\w+),\{title:e.id\?n\(`people.edit`\).*?children:\[\(0,\w+\.jsx\)\((\w+),\{label:n\(`common.name`\)', text[start.end():])
    if not end:
        raise ValueError('Person editor missing')
    editor = start.end() + end.start()
    hook, jsx, modal, field = start[1], end[1], end[2], end[3]
    view = text[start.start():editor]
    button = re.search(r'\(0,' + jsx + r'\.jsxs\)\(`button`,\{className:`btn primary`,onClick:\(\)=>o\(\{\}\),children:\[.*?e\(`people.new`\)\]\}\)', view)
    if not button:
        raise ValueError('New person action missing')
    view = once(view, button[0], f'[(0,{jsx}.jsx)(\x60button\x60,{{type:"button",className:"btn",onClick:()=>setMergeOpen(true),children:FalconPeopleMergeCopy().title}}),{button[0]}]')
    view = once(view, 'l=(lq=>', f'[mergeOpen,setMergeOpen]=(0,{hook}.useState)(false),l=(lq=>')
    view = once(view, 'children:e(`people.debtSignHint`)}),a&&', f'children:e(\x60people.debtSignHint\x60)}}),mergeOpen&&(0,{jsx}.jsx)(FalconPeopleMerge,{{run:t,onClose:()=>setMergeOpen(false)}}),a&&')
    view = once(view, 'children:n.name}),n.note&&', f'children:n.name}}),FalconPersonAliases(n.contacts)&&(0,{jsx}.jsx)(\x60div\x60,{{className:"muted small",dir:"auto",children:FalconPersonAliases(n.contacts)}}),n.note&&')
    component = r"""
function FalconPeopleMergeCopy() {
  const tr = {title:'Kişileri birleştir',keep:'Ana kişi',other:'Birleştirilecek kişi',search:'Ad veya telefon ara',choose:'Kişi seçin',hint:'İki kaydın aynı kişiye ait olduğunu doğrulayın. Diğer ad ve bağlı kayıtlar ana kişiye aktarılır.',missing:'İki farklı kişi seçin.',failure:'Kişiler yüklenemedi.',saved:'Kişiler birleştirildi.'};
  const en = {title:'Merge people',keep:'Person to keep',other:'Person to merge',search:'Search by name or phone',choose:'Select a person',hint:'Confirm both records belong to the same person. The other name and linked records move to the person you keep.',missing:'Select two different people.',failure:'Could not load people.',saved:'People merged.'};
  const ar = {title:'دمج الأشخاص',keep:'الشخص الأساسي',other:'الشخص المراد دمجه',search:'البحث بالاسم أو الهاتف',choose:'اختر شخصًا',hint:'تأكد أن السجلين للشخص نفسه. سينتقل الاسم الآخر والسجلات المرتبطة إلى الشخص الأساسي.',missing:'اختر شخصين مختلفين.',failure:'تعذر تحميل الأشخاص.',saved:'تم دمج السجلين.'};
  return {tr,en,ar}[document.documentElement.lang.slice(0,2)] || tr;
}
function FalconPersonAliases(contacts) {
  try { const names = JSON.parse(contacts || '{}')._aliases; return Array.isArray(names) ? names.join(' · ') : ''; } catch { return ''; }
}
function FalconPeopleMerge({run,onClose}) {
  const copy = FalconPeopleMergeCopy();
  const [people,setPeople] = REACT.useState([]);
  const [query,setQuery] = REACT.useState('');
  const [keep,setKeep] = REACT.useState('');
  const [other,setOther] = REACT.useState('');
  const [error,setError] = REACT.useState('');
  REACT.useEffect(()=>{
    let live = true;
    window.falcon.db.all('SELECT id,name,phone,contacts FROM people ORDER BY name COLLATE NOCASE')
      .then(rows=>{if(live)setPeople(rows);}).catch(()=>{if(live)setError(copy.failure);});
    return ()=>{live=false;};
  },[]);
  const lower = value=>value.normalize('NFKC').toLocaleLowerCase(document.documentElement.lang||'tr');
  const search = lower(query.trim());
  function picker(label,value,change,exclude) {
    const rows = people.filter(person=>String(person.id)===value || (String(person.id)!==exclude &&
      (!search || lower([person.name,person.phone,FalconPersonAliases(person.contacts)].filter(Boolean).join(' ')).includes(search))));
    return JSX.jsx(FIELD,{label,span:2,children:JSX.jsxs('select',{value,onChange:event=>{change(event.target.value);setError('');},children:[
      JSX.jsx('option',{value:'',children:copy.choose}),
      ...rows.map(person=>JSX.jsx('option',{value:String(person.id),children:[person.name,person.phone].filter(Boolean).join(' · ')},person.id))
    ]})});
  }
  return JSX.jsxs(MODAL,{title:copy.title,onClose,submitLabel:copy.title,onSubmit:async()=>{
    if(!keep || !other || keep===other){setError(copy.missing);throw Error(copy.missing);}
    await run('mergePeople',{keep_id:Number(keep),merge_id:Number(other)},{success:copy.saved});
  },children:[
    JSX.jsx(FIELD,{label:copy.search,span:2,children:JSX.jsx('input',{type:'search',value:query,autoFocus:true,onChange:event=>setQuery(event.target.value)})}),
    picker(copy.keep,keep,setKeep,other),picker(copy.other,other,setOther,keep),
    JSX.jsx('p',{className:'muted small span-2',children:copy.hint}),
    error && JSX.jsx('div',{className:'span-2',role:'alert',children:error})
  ]});
}
"""
    for old, new in [('REACT', hook), ('JSX', jsx), ('MODAL', modal), ('FIELD', field)]:
        component = component.replace(old, new)
    return quick_access(text[:start.start()] + component + view + text[editor:])


mode, destination, *args = sys.argv[1:]
path = Path(destination)
source = path.read_text(encoding='utf-8')
if mode == 'service':
    reference = Path(args[0] if args else 'electron/services.js').read_text(encoding='utf-8')
    result = service(source, reference)
else:
    result = ui(source)
with path.open('w', encoding='utf-8', newline='\n') as target:
    target.write(result)
