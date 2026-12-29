#!/usr/bin/env python3
"""The tools of the AI for the panel, as an MCP server that Codex starts for every run.

Everything goes through the normal API of the panel, with a token of the person who wrote the
message that expires after the run. So the panel itself checks what they may do, and every action
is in its activity log.
"""
import http.client
import json
import os
import re
import socket
import sys
import urllib.error
import urllib.parse
import urllib.request

PANEL = os.environ.get('PANEL_URL', 'http://127.0.0.1:8000').rstrip('/')
TOKEN = os.environ.get('PANEL_TOKEN', '')
ASK = set(filter(None, os.environ.get('ZEUS_ASK', '').split(',')))
BLOCKED = set(filter(None, os.environ.get('ZEUS_BLOCKED', '').split(',')))
MAX_TEXT = 256 * 1024
MAX_WRITE = 1024 * 1024
UUID_RE = re.compile(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')


class ToolError(Exception):
    pass


def api(method, path, query=None, body=None, raw=None, text=False):
    url = PANEL + path + ('?' + urllib.parse.urlencode(query) if query else '')
    headers = {'Authorization': 'Bearer ' + TOKEN, 'Accept': 'application/json', 'User-Agent': 'zeus-ai'}
    data = None
    if raw is not None:
        data, headers['Content-Type'] = raw.encode(), 'text/plain'
    elif body is not None:
        data, headers['Content-Type'] = json.dumps(body).encode(), 'application/json'
    request = urllib.request.Request(url, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            payload = response.read(8 * 1024 * 1024).decode('utf-8', 'replace')
    except urllib.error.HTTPError as exc:
        detail = exc.read(4000).decode('utf-8', 'replace')
        try:
            detail = '; '.join(json.loads(detail).get('errors') or []) or detail
        except (ValueError, AttributeError, TypeError):
            pass
        raise ToolError('The panel answered %d: %s' % (exc.code, detail[:800]))
    except (urllib.error.URLError, OSError) as exc:
        raise ToolError('The panel cannot be reached at %s: %s' % (PANEL, exc))
    if text:
        return payload
    try:
        return json.loads(payload) if payload.strip() else {}
    except ValueError:
        return payload


class Socket(http.client.HTTPConnection):
    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.sock.connect(os.environ['ZEUS_SOCKET'])


def permit(action, summary, details=''):
    """Lets an admin decide about actions that need one. Blocks until there is an answer."""
    if action not in ASK:
        return
    try:
        connection = Socket('bridge')
        connection.request('POST', '/ask', json.dumps({'action': action, 'summary': summary, 'details': details}).encode(),
                           {'X-Zeus-Run': os.environ.get('ZEUS_RUN', '')})
        status = json.loads(connection.getresponse().read()).get('status')
    except (OSError, ValueError, KeyError, http.client.HTTPException) as exc:
        raise ToolError('An admin has to allow this, but could not be asked: %s' % exc)
    if status != 'allowed':
        raise ToolError('An admin denied this action. Do not try to reach the same goal in another way. Tell the user about it.'
                        if status == 'denied' else 'No admin answered in time. The action was not carried out.')


_names = {}


def server(args):
    """The base path of a server. Also knows which servers the AI must not touch."""
    given = str(args.get('server') or '').strip().lower()
    if not re.fullmatch(r'[0-9a-f]{8}|' + UUID_RE.pattern, given):
        raise ToolError('Pass the short id or uuid of a server from list_servers.')
    if given not in _names:
        found = api('GET', '/api/client/servers/' + given)['server']
        if found['uuid'] in BLOCKED:
            raise ToolError('An admin excluded this server from the AI.')
        _names[given] = found
    return '/api/client/servers/' + _names[given]['uuid']


def name(args):
    server(args)
    return _names[str(args['server']).strip().lower()]['name']


def pages(path, key, query=None, most=20):
    rows = []
    for page in range(1, most + 1):
        found = api('GET', path, {**(query or {}), 'page': page, 'per_page': 100})[key]
        rows += found['data']
        if len(rows) >= found['total'] or not found['data']:
            break
    return rows


def row(s):
    allocation = s.get('allocation') or {}
    return {
        'id': s['uuid_short'], 'uuid': s['uuid'], 'name': s['name'], 'description': s.get('description'),
        'egg': (s.get('egg') or {}).get('name'), 'node': s.get('node_name'), 'status': s.get('status'),
        'suspended': s.get('is_suspended'), 'is_owner': s.get('is_owner'),
        'address': '%s:%s' % (allocation.get('ip_alias') or allocation.get('ip'), allocation.get('port')) if allocation else None,
        'limits': s.get('limits'), 'permissions': s.get('permissions'),
    }


def list_servers(args):
    query = {'search': args['search']} if args.get('search') else {}
    found = pages('/api/client/servers', 'servers', query)
    # Servers of other people, for those whose role shows them. Everybody else gets their own again.
    found += pages('/api/client/servers', 'servers', {**query, 'other': 'true'})
    return [row(s) for s in {s['uuid']: s for s in found}.values() if s['uuid'] not in BLOCKED]


def server_status(args):
    base = server(args)
    answer = {**row(api('GET', base)['server'])}
    try:
        answer['resources'] = api('GET', base + '/resources')['resources']
    except ToolError as exc:
        answer['resources'] = str(exc)
    return answer


def power(args):
    base = server(args)
    if args.get('action') not in ('start', 'stop', 'restart', 'kill'):
        raise ToolError('action must be start, stop, restart or kill.')
    permit('power', '%s: %s' % (name(args), args['action']))
    api('POST', base + '/power', body={'action': args['action']})
    return 'ok'


def send_command(args):
    base, command = server(args), str(args.get('command') or '').strip()
    if not command:
        raise ToolError('command is missing.')
    permit('console', '%s: run a console command' % name(args), command)
    api('POST', base + '/command', body={'command': command})
    return 'ok, see console_log for the answer of the server'


def console_log(args):
    lines = max(1, min(1000, int(args.get('lines') or 100)))
    return api('GET', server(args) + '/logs', {'lines': lines}, text=True)[-MAX_TEXT:]


def list_files(args):
    entries, base = [], server(args) + '/files/list'
    for page in range(1, 11):
        found = api('GET', base, {'directory': args.get('directory') or '/', 'page': page, 'per_page': 100})['entries']
        entries += found['data']
        if len(entries) >= found['total'] or not found['data']:
            break
    return [{k: e.get(k) for k in ('name', 'directory', 'size', 'modified')} for e in entries]


def read_file(args):
    text = api('GET', server(args) + '/files/contents', {'file': args['path']}, text=True)
    return text if len(text) <= MAX_TEXT else text[:MAX_TEXT] + '\n[cut off, the file is longer]'


def write_file(args):
    base, content = server(args), str(args.get('content') or '')
    if len(content.encode()) > MAX_WRITE:
        raise ToolError('The content is too long (at most 1 MB).')
    permit('files', '%s: write %s' % (name(args), args['path']), content)
    api('POST', base + '/files/write', {'file': args['path']}, raw=content)
    return 'ok'


def rename_file(args):
    base, move = server(args), {'from': args['from'], 'to': args['to']}
    permit('files', '%s: move %s to %s' % (name(args), args['from'], args['to']))
    return api('PUT', base + '/files/rename', body={'root': args.get('root') or '/', 'files': [move]})


def delete_files(args):
    base, files = server(args), args.get('files')
    if not isinstance(files, list) or not files:
        raise ToolError('files must be a list of names inside of root.')
    permit('delete', '%s: delete %d files or folders' % (name(args), len(files)),
           '\n'.join([args.get('root') or '/', *map(str, files)]))
    return api('POST', base + '/files/delete', body={'root': args.get('root') or '/', 'files': files})


def create_folder(args):
    base = server(args)
    permit('files', '%s: create the folder %s' % (name(args), args['name']))
    api('POST', base + '/files/create-directory', body={'root': args.get('root') or '/', 'name': args['name']})
    return 'ok'


def download_file(args):
    base = server(args)
    permit('files', '%s: download a file' % name(args), args['url'])
    body = {'root': args.get('directory') or '/', 'url': args['url'], 'foreground': False}
    if args.get('filename'):
        body['name'] = args['filename']
    api('POST', base + '/files/pull', body=body)
    return 'The download has started. Check with list_files that it is complete.'


def decompress(args):
    base = server(args)
    permit('files', '%s: extract %s' % (name(args), args['file']))
    api('POST', base + '/files/decompress', body={'root': args.get('root') or '/', 'file': args['file'], 'foreground': False})
    return 'The extraction has started. Check with list_files that it is complete.'


def get_startup(args):
    base = server(args)
    found = api('GET', base)['server']
    return {'startup': found.get('startup'), 'image': found.get('image'), 'variables': api('GET', base + '/startup/variables')['variables']}


def set_startup_variable(args):
    base, key, value = server(args), args['key'], str(args.get('value') if args.get('value') is not None else '')
    permit('startup', '%s: change the variable %s' % (name(args), key), '%s=%s' % (key, value))
    api('PUT', base + '/startup/variables', body={'variables': [{'env_variable': key, 'value': value}]})
    return 'ok, a restart of the server is needed'


def list_backups(args):
    return pages(server(args) + '/backups', 'backups')


def create_backup(args):
    return api('POST', server(args) + '/backups', body={**({'name': args['name']} if args.get('name') else {}), 'ignored_files': []})


def list_allocations(args):
    return pages(server(args) + '/allocations', 'allocations')


def kind_of(method, path):
    """Which permission of an admin a request needs, so that panel_api is no way around the other tools."""
    if method == 'GET':
        # Asking for a file or the console over a GET is reading, all of it is checked by the panel.
        return None
    rest = re.sub(r'^/api/client/servers/[^/]+', '', path)
    if rest == path:
        return 'other'
    for start, kind in (('/files/delete', 'delete'), ('/files/trash', 'delete'), ('/files', 'files'), ('/power', 'power'),
                        ('/command', 'console'), ('/startup', 'startup'), ('/backups', 'backups'), ('/settings/install', 'reinstall')):
        if rest == start or rest.startswith(start + '/'):
            if kind == 'files' and rest == '/files/sqlite-query':
                return 'delete'
            # Creating a backup is harmless, restoring, changing or deleting one is not.
            return None if kind == 'backups' and method == 'POST' and rest == start else kind
    return 'other'


def panel_api(args):
    method, path = str(args.get('method') or 'GET').upper(), str(args.get('path') or '')
    if method not in ('GET', 'POST', 'PUT', 'PATCH', 'DELETE'):
        raise ToolError('Unknown method.')
    if not re.fullmatch(r'/api/(client|admin)(/[A-Za-z0-9_:@.-]+)*', path) or any(p in ('.', '..') for p in path.split('/')):
        raise ToolError('path must start with /api/client or /api/admin and must not contain a query. Use the field query for it.')
    if '/zeus/' in path + '/':
        raise ToolError('The settings of the AI are only for people.')
    match = re.match(r'/api/client/servers/([0-9a-f]{8}(?:-[0-9a-f-]{27})?)(?=/|$)', path)
    title = '%s %s' % (method, path)
    if match:
        chosen, rest = {'server': match.group(1)}, path[match.end():]
        title, path = '%s: %s %s' % (name(chosen), method, rest or '/'), server(chosen) + rest
    kind = kind_of(method, path)
    body = args.get('body')
    if kind:
        permit(kind, title, json.dumps(body, indent=1, ensure_ascii=False) if body is not None else '')
    answer = api(method, path, args.get('query') or None, body=body if body is not None else (None if method == 'GET' else {}))
    text = answer if isinstance(answer, str) else json.dumps(answer, ensure_ascii=False)
    return text if len(text) <= MAX_TEXT else text[:MAX_TEXT] + '\n[cut off, ask for less with page, per_page or search]'


_spec = None


def panel_api_docs(args):
    global _spec
    if _spec is None:
        _spec = api('GET', '/openapi.json')
    if not isinstance(_spec, dict) or 'paths' not in _spec:
        raise ToolError('The panel does not offer its API documentation.')
    if args.get('path'):
        found = _spec['paths'].get(args['path']) or _spec['paths'].get(args['path'].rstrip('/') + '/')
        if not found:
            raise ToolError('Unknown path. Search for it first.')
        used, open_refs = {}, set(re.findall(r'"#/components/schemas/([^"]+)"', json.dumps(found)))
        while open_refs and len(used) < 40:
            ref = open_refs.pop()
            used[ref] = (_spec.get('components') or {}).get('schemas', {}).get(ref)
            open_refs |= set(re.findall(r'"#/components/schemas/([^"]+)"', json.dumps(used[ref]))) - set(used)
        return json.dumps({'path': found, 'schemas': used}, ensure_ascii=False)[:MAX_TEXT]
    words = str(args.get('search') or '').lower().split()
    hits = ['%s %s' % (method.upper(), path) for path, item in _spec['paths'].items() for method in item
            if method in ('get', 'post', 'put', 'patch', 'delete') and all(w in (method + ' ' + path).lower() for w in words)]
    return hits[:200] or 'Nothing found. Use fewer or other words, for example "backups".'


def text(description):
    return {'type': 'string', 'description': description}


SERVER = {'server': text('Short id or uuid from list_servers')}
ROOT = {'root': text('Folder the names are relative to, "/" if left out')}
TOOLS = {
    'list_servers': (list_servers, 'The game servers this person can access, with address, limits and permissions.', {'search': text('Part of the name')}, []),
    'server_status': (server_status, 'Details, state and current usage of one server.', SERVER, ['server']),
    'power': (power, 'Start, stop, restart or kill a server.', {**SERVER, 'action': {'type': 'string', 'enum': ['start', 'stop', 'restart', 'kill']}}, ['server', 'action']),
    'send_command': (send_command, 'Run a command in the console of a running server.', {**SERVER, 'command': text('Without a leading slash')}, ['server', 'command']),
    'console_log': (console_log, 'The latest lines of the console.', {**SERVER, 'lines': {'type': 'integer', 'minimum': 1, 'maximum': 1000}}, ['server']),
    'list_files': (list_files, 'The content of a folder of the server.', {**SERVER, 'directory': text('"/" is the folder of the server')}, ['server']),
    'read_file': (read_file, 'Read a text file of the server.', {**SERVER, 'path': text('Path of the file')}, ['server', 'path']),
    'write_file': (write_file, 'Create or overwrite a text file of the server.', {**SERVER, 'path': text('Path of the file'), 'content': text('The complete new content')}, ['server', 'path', 'content']),
    'rename_file': (rename_file, 'Rename or move a file or folder.', {**SERVER, **ROOT, 'from': text('Old name'), 'to': text('New name')}, ['server', 'from', 'to']),
    'delete_files': (delete_files, 'Delete files or folders. Only when the person clearly asked for it.', {**SERVER, **ROOT, 'files': {'type': 'array', 'items': {'type': 'string'}}}, ['server', 'files']),
    'create_folder': (create_folder, 'Create a folder.', {**SERVER, **ROOT, 'name': text('Name of the folder')}, ['server', 'name']),
    'download_file': (download_file, 'Let the node download a file from the internet into the server, such as a plugin.', {**SERVER, 'url': text('Direct https link'), 'directory': text('Target folder'), 'filename': text('Name of the file')}, ['server', 'url']),
    'decompress': (decompress, 'Extract an archive.', {**SERVER, **ROOT, 'file': text('Name of the archive')}, ['server', 'file']),
    'get_startup': (get_startup, 'Startup command, image and variables (version, build and so on).', SERVER, ['server']),
    'set_startup_variable': (set_startup_variable, 'Change a startup variable.', {**SERVER, 'key': text('env_variable from get_startup'), 'value': text('New value')}, ['server', 'key', 'value']),
    'list_backups': (list_backups, 'The backups of a server.', SERVER, ['server']),
    'create_backup': (create_backup, 'Start a new backup.', {**SERVER, 'name': text('Name of the backup')}, ['server']),
    'list_allocations': (list_allocations, 'The ports of a server.', SERVER, ['server']),
    'panel_api_docs': (panel_api_docs, 'Search the API of the panel, or get the details of one path. Use it before panel_api.', {'search': text('Words of the path, such as "schedules" or "post admin servers"'), 'path': text('Exact path from a search, to get its parameters')}, []),
    'panel_api': (panel_api, 'Any other request to the API of the panel, such as schedules, databases, subusers, or for admins servers, nodes, eggs and users.', {'method': {'type': 'string', 'enum': ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']}, 'path': text('Starts with /api/client or /api/admin'), 'query': {'type': 'object', 'additionalProperties': True}, 'body': {'type': 'object', 'additionalProperties': True}}, ['method', 'path']),
}


def call(params):
    entry = TOOLS.get(params.get('name'))
    args = params.get('arguments') or {}
    try:
        if not entry:
            raise ToolError('Unknown tool.')
        missing = [k for k in entry[3] if args.get(k) is None]
        if missing:
            raise ToolError('Missing: ' + ', '.join(missing))
        answer = entry[0](args)
        answer = answer if isinstance(answer, str) else json.dumps(answer, ensure_ascii=False, indent=1)
        return {'content': [{'type': 'text', 'text': answer or '(empty)'}]}
    except (ToolError, ValueError, KeyError, TypeError) as exc:
        return {'content': [{'type': 'text', 'text': 'Error: %s' % exc}], 'isError': True}


def handle(message):
    method = message.get('method')
    if method == 'initialize':
        return {'protocolVersion': (message.get('params') or {}).get('protocolVersion') or '2025-06-18',
                'capabilities': {'tools': {'listChanged': False}}, 'serverInfo': {'name': 'zeus-panel', 'version': '1.0.0'},
                'instructions': 'The game panel, with the rights of the person who wrote the message.'}
    if method == 'tools/list':
        return {'tools': [{'name': key, 'description': about, 'inputSchema': {'type': 'object', 'properties': fields, 'required': required, 'additionalProperties': False}}
                          for key, (_, about, fields, required) in TOOLS.items()]}
    if method == 'tools/call':
        return call(message.get('params') or {})
    if method == 'ping':
        return {}
    return None


def main():
    for line in sys.stdin:
        try:
            message = json.loads(line)
        except ValueError:
            continue
        if not isinstance(message, dict) or message.get('id') is None:
            continue
        result = handle(message)
        answer = {'result': result} if result is not None else {'error': {'code': -32601, 'message': 'Unknown method'}}
        print(json.dumps({'jsonrpc': '2.0', 'id': message['id'], **answer}), flush=True)


if __name__ == '__main__':
    main()
