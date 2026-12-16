#!/usr/bin/env python3
"""Install the notes attachment migration and connect the note screens in built bundles."""

import re
import sys
from pathlib import Path


def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError(f"Expected one match for {old[:90]}")
    return source.replace(old, new, 1)


def patch_service(source):
    if "name: 'note-attachments'" in source:
        return source
    desktop_schema = Path('electron/schema.js').read_text(encoding='utf8')
    start = desktop_schema.index("name: 'note-attachments'")
    migration = desktop_schema[desktop_schema.rindex('migrations.push({', 0, start):desktop_schema.index('\n});', start) + 4]
    anchor = "  sql: 'ALTER TABLE internet_services ADD COLUMN additional_contacts TEXT;',\n});"
    source = replace_once(source, anchor, anchor + '\n\n' + migration)

    desktop = Path('electron/services.js').read_text(encoding='utf8')
    start = '  function saveNote('
    end = '  // ---------- v1.46:'
    code = desktop[desktop.index(start):desktop.index(end, desktop.index(start))]
    i = source.index(start)
    source = source[:i] + code + source[source.index(end, i):]
    source = replace_once(source, "invoice_files: 'file_path' };", "invoice_files: 'file_path', note_files: 'file_path' };")
    source = replace_once(source, "['invoice_files', 'file_path']];", "['invoice_files', 'file_path'], ['note_files', 'file_path']];")
    return replace_once(source, "'gifts', 'sales', 'purchases'];", "'gifts', 'sales', 'purchases', 'notes'];")


def patch_ui(source):
    i = source.index('function FalconNotesPage(')
    j = source.index('function FalconNoteForm(', i)
    k = source.index('function ', j + len('function '))
    page, form = source[i:j], source[j:k]
    if 'window.FalconNoteFiles.editor' in form:
        return source

    react = re.search(r'\(0,([\w$]+)\.useState\)', form)[1]
    render = f'{react}.createElement'
    field = re.search(r'(\(0,[\w$]+\.jsx\)\([\w$]+,\{label:)tr\(`notes.color`\)', form)[1]
    sql = """SELECT notes.*,
      (SELECT json_group_array(json_object('id', id, 'file_path', file_path,
       'original_name', original_name, 'mime_type', mime_type))
       FROM (SELECT id, file_path, original_name, mime_type FROM note_files WHERE note_id = notes.id ORDER BY id)) AS attachments
      FROM notes ORDER BY pinned DESC, COALESCE(updated_at, created_at) DESC, id DESC"""
    page = replace_once(page, 'SELECT * FROM notes ORDER BY pinned DESC, COALESCE(updated_at, created_at) DESC, id DESC', sql)
    page = replace_once(page, '{run:run,confirm:confirm}', '{run:run,confirm:confirm,toast:noteFileToast}')
    page = replace_once(page, 'children:n.body}):null,', 'children:n.body}):null,'
        f'window.FalconNoteFiles.list({render},n,msg=>noteFileToast(msg,`error`)),')
    form = replace_once(form, '{run:run}', '{run:run,toast:noteFileToast}')
    form = replace_once(form, '),ch=key=>e=>', f'),[draft,setDraft]=(0,{react}.useState)({{pending:[],removed:[],selecting:0}}),ch=key=>e=>')
    form = replace_once(form, 'onSubmit:()=>run(`saveNote`,Object.assign({id:note.id},f))',
        'onSubmit:()=>window.FalconNoteFiles.save(run,note,f,draft,msg=>noteFileToast(msg,`error`))')
    form = replace_once(form, field + 'tr(`notes.color`)',
        field + f'window.FalconNoteFiles.t(`attachments`),span:2,group:!0,children:window.FalconNoteFiles.editor({render},note,draft,setDraft,msg=>noteFileToast(msg,`error`))}}),' + field + 'tr(`notes.color`)')
    return source[:i] + page + form + source[k:]


if __name__ == '__main__':
    mode, *files = sys.argv[1:]
    for name in files:
        path = Path(name)
        source = path.read_text(encoding='utf8')
        updated = {'service': patch_service, 'ui': patch_ui}[mode](source)
        if updated != source:
            path.write_text(updated, encoding='utf8')
