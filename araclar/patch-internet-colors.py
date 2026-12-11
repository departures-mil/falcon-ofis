"""Apply Falcon Ofis Internet and material changes to the existing renderer bundles."""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError(f"Expected one occurrence of {old[:100]!r}")
    return source.replace(old, new)


def patch_phone_services(source):
    if 'internet-additional-contacts' in source:
        return source
    services = (ROOT / 'electron/services.js').read_text(encoding='utf8')
    schema = (ROOT / 'electron/schema.js').read_text(encoding='utf8')
    start = '  function saveInternet({'
    end = '  function setInternetReach({'
    source = replace_once(source, source[source.index(start):source.index(end)],
                          services[services.index(start):services.index(end)])
    anchor = '    CREATE INDEX idx_invoice_files_inv ON invoice_files(invoice_id);\n  `,\n});\n'
    migration = re.search(r"migrations\.push\(\{\n  version: \d+,\n  name: 'internet-additional-contacts',\n[^}]+\}\);", schema)
    return replace_once(source, anchor, anchor + '\n' + migration[0] + '\n')


def patch_internet(source):
    if 'function FalconInternetContacts' in source:
        return source
    fields = re.search(r'\(0,(\w+)\.jsx\)\((\w+),\{label:n\(`internet.phone`\).*?(?=\(0,\1\.jsx\)\(\2,\{label:n\(`internet.contactNote`\))', source)
    jsx, field = fields.group(1, 2)
    form = r"""
function FalconInternetContacts(row) {
  let saved = {};
  try { saved = JSON.parse(row.additional_contacts || '{}') || {}; } catch {}
  return Object.fromEntries(['phone', 'whatsapp', 'telegram'].map(channel => {
    const extras = Array.isArray(saved[channel]) ? saved[channel].filter(value => typeof value === 'string' && value) : [];
    return [channel, [row[channel], ...extras].filter(Boolean)];
  }));
}
function FalconInternetContactFields({contacts, onChange, tr}) {
  const labels = {phone: tr('internet.phone'), whatsapp: 'WhatsApp', telegram: 'Telegram'};
  const lang = document.documentElement.lang.slice(0, 2);
  const add = {tr: 'Ekle', en: 'Add', ar: 'إضافة'}[lang] || 'Ekle';
  return Object.keys(labels).map(channel => {
    const label = labels[channel];
    const values = contacts[channel].length ? contacts[channel] : [''];
    const update = (index, value) => onChange(channel, values.map((old, i) => i === index ? value : old));
    const rows = values.map((value, index) =>
      (0,@JSX@.jsxs)('div', {style: {display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 8}, children: [
        FalconE('input', {value, dir: 'ltr', inputMode: channel === 'telegram' ? 'text' : 'tel',
          'aria-label': label + ' ' + (index + 1), onChange: event => update(index, event.target.value)}),
        FalconE('button', {type: 'button', className: 'icon-btn', disabled: values.length === 1 && !value,
          'aria-label': tr('common.delete') + ' ' + label + ' ' + (index + 1),
          onClick: () => onChange(channel, values.filter((_, i) => i !== index))}, '×')
      ]}, index));
    return (0,@JSX@.jsx)(@FIELD@, {label, span: 2, group: true,
      hint: channel === 'telegram' ? tr('internet.tgHint') : channel === 'whatsapp' ? tr('internet.waHint') : undefined,
      children: FalconE('div', {style: {display: 'grid', gap: 8}}, rows,
        FalconE('button', {type: 'button', className: 'btn small ghost', style: {justifySelf: 'start'},
          'aria-label': label + ' · ' + add, onClick: () => onChange(channel, [...values, ''])}, '+ ' + add))
    }, channel);
  });
}
function FalconInternetContactLinks({row, tr, open, links, phoneIcon}) {
  const contacts = FalconInternetContacts(row);
  const viaPhone = !contacts.whatsapp.length;
  const groups = [
    ['phone', contacts.phone, tr('internet.phone'), 0],
    ['whatsapp', viaPhone ? contacts.phone : contacts.whatsapp, 'WhatsApp', 1],
    ['telegram', contacts.telegram, 'Telegram', 1]
  ];
  return groups.flatMap(([channel, values, label, skip]) => values.slice(skip).map((value, index) => {
    const link = links[channel](value);
    return (0,@JSX@.jsxs)('div', {className: 'reach-row', children: [
      channel === 'phone' ? FalconE(phoneIcon, {size: 15}) : null,
      FalconE('span', {className: 'reach-label'}, FalconE('strong', null, label), ' ',
        FalconE('span', {dir: 'ltr', className: 'muted small'}, value)),
      link ? FalconE('button', {type: 'button', className: 'btn small ghost', onClick: () => open(link)},
        tr(channel === 'phone' ? 'internet.call' : 'internet.open')) : null
    ]}, channel + ':' + index);
  }));
}
""".replace('@JSX@', jsx).replace('@FIELD@', field)
    source = replace_once(source, fields[0],
        f"(0,{jsx}.jsx)(FalconInternetContactFields,{{contacts:i.contacts,tr:n,"
        "onChange:(channel,values)=>a(form=>({...form,contacts:{...form.contacts,[channel]:values}}))}),")
    source = replace_once(source, 'phone:e.phone??``,whatsapp:e.whatsapp??``,telegram:e.telegram??``,',
                          'contacts:FalconInternetContacts(e),')

    card = re.search(r'e\.phone&&\(0,\w+\.jsxs\)\(`div`,\{className:`reach-row`,children:\[\(0,\w+\.jsx\)\((\w+),\{size:15\}\).*?onClick:\(\)=>(\w+)\((\w+)\(e\.phone\)\).*?link:(\w+)\(e\.whatsapp\|\|e\.phone\).*?link:(\w+)\(e\.telegram\),value:e\.telegram\}\),', source)
    phone_icon, open_link, phone_link, whatsapp_link, telegram_link = card.group(1, 2, 3, 4, 5)
    primary = re.sub(r'e\.phone&&.*?(?=\(0,\w+\.jsx\)\(\w+,\{s:e,channel:`whatsapp`)', '', card[0], count=1)
    links = (f"(0,{jsx}.jsx)(FalconInternetContactLinks,{{row:e,tr:s,open:{open_link},phoneIcon:{phone_icon},"
             f"links:{{phone:{phone_link},whatsapp:{whatsapp_link},telegram:{telegram_link}}}}}),")
    source = replace_once(source, card[0], primary + links)
    anchor = re.search(r'function \w+\(\{service:e,onClose:t\}\)\{.*?contacts:FalconInternetContacts', source)
    return source[:anchor.start()] + form + source[anchor.start():]


def patch_colors(source):
    if '`brown`,`beige`,`black`' in source:
        return source
    source = replace_once(source, '`brown`,`black`,`gray`,`white`,`other`',
                          '`brown`,`beige`,`black`,`gray`,`white`,`other`')
    for old, label in [('Kahverengi', 'Bej'), ('Brown', 'Beige'), ('بني', 'بيج')]:
        source = replace_once(source, f'brown:`{old}`,black:', f'brown:`{old}`,beige:`{label}`,black:')
    source = replace_once(source, 'l<.15?c>.82?`white`:`gray`:u>=12',
                          'l<.15?c>.82?`white`:`gray`:u>=28&&u<67&&c>=.68&&c<=.94&&l<=.63?`beige`:u>=12')
    return replace_once(source, 'className:`color-dot small fam-${t}`',
                        'className:`color-dot small fam-${t}`,style:t===`beige`?{background:`#e6daa6`}:undefined')


path = Path(sys.argv[1])
source = path.read_text(encoding='utf8')
source = patch_phone_services(source) if '--phone-services' in sys.argv else patch_colors(patch_internet(source))
path.write_text(source, encoding='utf8', newline='\n')
