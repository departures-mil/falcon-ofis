#!/usr/bin/env python3
"""Add the note state migration and connect the bundled Android and Windows note cards."""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHR = chr(96)


def once(source, old, new):
    if source.count(old) != 1:
        raise ValueError(f'Expected one match for {old[:90]!r}')
    return source.replace(old, new, 1)


def service(source):
    if "name: 'note-state'" in source:
        return source
    schema = (ROOT / 'electron/schema.js').read_text(encoding='utf8')
    def migration_block(text, name):
        i = text.index(f"name: '{name}'")
        return text[text.rindex('migrations.push({', 0, i):text.index('\n});', i) + 4]

    migration = migration_block(schema, 'note-state')
    anchor = migration_block(source, 'internet-attachments')
    source = once(source, anchor, anchor + '\n\n' + migration)
    desktop = (ROOT / 'electron/services.js').read_text(encoding='utf8')
    start = '  function setNoteState('
    end = '  function deleteNote({ id }) {'
    code = desktop[desktop.index(start):desktop.index(end)]
    source = once(source, end, code + end)
    return once(source, 'saveNote, pinNote, deleteNote,', 'saveNote, pinNote, setNoteState, deleteNote,')


def ui(source):
    start = source.index('function FalconNotesPage(')
    end = source.index('function FalconNoteForm(', start)
    page = source[start:end]
    if 'FalconNoteFiles.stateActions' in page:
        return source
    react = re.search(r'\(0,([\w$]+)\.useState\)', page)[1]
    page = once(page, 'FROM notes ORDER BY pinned DESC', 'FROM notes ORDER BY collapsed ASC, pinned DESC')
    color = '(n.color?` note-`+n.color:``)'
    page = once(page, color + ',children', color + '+window.FalconNoteFiles.stateClass(n),children')
    page = once(page, 'onClick:()=>setEdit(n),children:n.title', 'onClick:n.collapsed?undefined:()=>setEdit(n),children:n.title')
    marker = f'className:{CHR}net-actions{CHR},children:['
    page = once(page, marker,
                f'className:{CHR}net-actions note-card-actions{CHR},children:['
                f'...window.FalconNoteFiles.stateActions({react}.createElement,n,run),...(n.collapsed?[]:[')
    page = once(page, '})]})]}),n.body?', '})])]})]}),...(n.collapsed?[]:[n.body?')
    page = once(page, '.slice(0,16)})]},n.id)', '.slice(0,16)})])]},n.id)')
    return source[:start] + page + source[end:]


if __name__ == '__main__':
    mode, *names = sys.argv[1:]
    for name in names:
        p = Path(name)
        source = p.read_bytes().decode('utf8')
        result = {'service': service, 'ui': ui}[mode](source)
        if source != result:
            p.write_bytes(result.encode('utf8'))

