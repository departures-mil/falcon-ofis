#!/usr/bin/env python3
"""Use individual color swatches in the shared material filter."""
import re
import sys
from pathlib import Path


COLOR_FILTER = r"""
function FalconMaterialColorKey(name, resolveColor) {
  const label = String(name ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
  const color = resolveColor(label) || (/^#[0-9a-f]{6}$/i.test(label) ? label : null);
  const key = color ? 'color:' + color.toLowerCase().replace(/\s+/g, '') : 'name:' + label.toLowerCase();
  return { key, label, color };
}
function FalconMaterialColors(rows, isFilament, resolveColor, compareColor) {
  const groups = new Map();
  for (const row of rows) {
    if (!isFilament(row)) continue;
    const color = FalconMaterialColorKey(row.name, resolveColor);
    const group = groups.get(color.key);
    if (group) group.count++;
    else groups.set(color.key, { ...color, count: 1 });
  }
  return [...groups.values()].sort((first, second) =>
    compareColor(first.label, second.label) || first.label.localeCompare(second.label));
}
"""


def exactly_one(pattern, source):
    matches = list(re.finditer(pattern, source))
    if len(matches) != 1:
        raise ValueError(f'Expected one material filter match, found {len(matches)}: {pattern}')
    return matches[0]


def patch(source):
    if 'function FalconMaterialColorKey(' in source:
        return source
    classifier = exactly_one(r'function \w+\(e\)\{let t=(\w+)\(e\);if\(!t\|\|!/\^#[^;]+;', source)
    resolve = classifier[1]
    model = exactly_one(
        r'(?P<key>\w+)=e=>(?P<is_filament>\w+)\(e\)\?\w+\(e\.name\)\.family:null,'
        r'\w+=\{\};for\(let e of (?P<rows>\w+)\)\{let t=(?P=key)\(e\);'
        r't&&\(\w+\[t\]=\(\w+\[t\]\|\|0\)\+1\)\}let (?P<groups>\w+)=\w+\.filter\(e=>\w+\[e\]\),', source)
    dot = exactly_one(
        r'className:\x60color-dot small fam-\$\{t\}\x60(?:,style:t===\x60beige\x60\?\{background:\x60#e6daa6\x60\}:undefined)?'
        r'\}\),e\(\x60materials\.family\.\$\{t\}\x60\),\x60 \x60,'
        r'(?P<count>\(0,\w+\.jsx\)\(\x60span\x60,\{className:\x60count\x60,children:)\w+\[t\]\}\)\]\},t\)\)', source)
    button = exactly_one(
        rf'{model["groups"]}\.map\(t=>\(0,\w+\.jsxs\)\(\x60button\x60,\{{type:\x60button\x60,'
        r'className:\x60chip\$\{s===t\?\x60 active\x60:\x60\x60\}\x60,onClick:\(\)=>c\(s===t\?\x60\x60:t\)', source)
    sorter = exactly_one(r'\w+\((\w+)\(e\.name\),\1\(t\.name\)\)', source[model.end():model.end()+650])[1]
    new_model = (
        f'{model["key"]}=e=>{model["is_filament"]}(e)?FalconMaterialColorKey(e.name,{resolve}).key:null;'
        f'let {model["groups"]}=FalconMaterialColors({model["rows"]},{model["is_filament"]},{resolve},'
        f'(a,b)=>{{let first={sorter}(a),second={sorter}(b);'
        'return first[0]-second[0]||first[1]-second[1]||first[2]-second[2]}),'
    )
    new_button = button[0].replace('s===t', 's===t.key').replace('\x60\x60:t)', '\x60\x60:t.key)')
    new_button += ',"aria-pressed":s===t.key'
    new_dot = (
        'className:\x60color-dot small\x60,style:t.color?{background:t.color}:undefined,"aria-hidden":!0}),'
        't.label||e(\x60materials.family.other\x60),\x60 \x60,'
        + dot['count'] + 't.count})]},t.key))'
    )
    for match, replacement in [(dot, new_dot), (button, new_button), (model, new_model)]:
        source = source[:match.start()] + replacement + source[match.end():]
    return source[:classifier.start()] + COLOR_FILTER + source[classifier.start():]


if __name__ == '__main__':
    target = Path(sys.argv[1])
    target.write_text(patch(target.read_text(encoding='utf-8')), encoding='utf-8', newline='\n')
