#!/usr/bin/env python3
"""Fake Supabase backend for testing: executes PostgREST-like ops against local Postgres
as role `authenticated` with auth.uid() set, so the real RLS/RPC rules apply."""
import json, subprocess, uuid, sys, os
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

PG = ['psql', '-h', '/tmp', '-p', '54329', '-U', 'postgres', '-d', os.environ.get('DB', 'sbt'), '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1']
HTML = sys.argv[1]
USERS = {}  # email -> (id, password)
RPC_TYPES = {'p_kind': 'text', 'p_source': 'text', 'p_lang': 'text', 'p_result': 'jsonb', 'p_error': 'text', 'p_title': 'text', 'p_match': 'uuid', 'p_tid': 'uuid', 'p_player': 'uuid', 'p_banned': 'boolean', 'p_report': 'uuid', 'p_action': 'text',
             'p_name': 'text', 'p_tag': 'text', 'p_code': 'text', 'p_rows': 'jsonb', 'p_flags': 'jsonb', 'p_pin': 'text', 'p_role': 'text', 'p_to': 'uuid', 'p_mode': 'text', 'p_start': 'timestamptz', 'p_msg': 'text', 'p_id': 'uuid', 'p_accept': 'boolean', 'p_room': 'text', 'p_pass': 'text', 'p_endpoint': 'text', 'p_p256dh': 'text', 'p_auth': 'text', 'p_ig': 'text', 'p_note': 'text', 'p_steps': 'jsonb', 'p_team': 'uuid', 'p_entries': 'uuid[]', 'p_players': 'uuid[]', 'p_ok': 'boolean', 'p_path': 'text'}

def dq(v):
    return "$Q$" + str(v).replace('$Q$', '') + "$Q$"

def ident(x):
    assert x.replace('_', '').isalnum(), x
    return '"' + x + '"'

def run_sql(user, sql, as_admin=False):
    pre = '' if as_admin else "set role authenticated; select set_config('request.jwt.claim.sub', %s, false) \\g /dev/null\n" % dq(user or '')
    p = subprocess.run(PG, input=pre + sql, capture_output=True, text=True)
    if p.returncode != 0:
        msg = p.stderr.strip().splitlines()
        msg = [l for l in msg if 'ERROR' in l] or msg
        return None, msg[0].split('ERROR:', 1)[-1].strip() if msg else 'error'
    return p.stdout.strip(), None

def handle(op):
    u = op.get('user')
    kind = op['kind']
    if kind == 'signup':
        out, _ = run_sql(None, "select count(*) from auth.users where email=%s;" % dq(op['email']), as_admin=True)
        if out.strip() != '0': return {'error': {'message': 'User already registered'}}
        uid = str(uuid.uuid4())
        run_sql(None, "insert into auth.users(id,email,encrypted_password) values (%s, %s, crypt(%s, gen_salt('bf')));" % (dq(uid), dq(op['email']), dq(op['password'])), as_admin=True)
        return {'data': {'user': {'id': uid, 'email': op['email']}}}
    if kind == 'signin':
        out, _ = run_sql(None, "select id from auth.users where email=%s and encrypted_password = crypt(%s, encrypted_password);" % (dq(op['email']), dq(op['password'])), as_admin=True)
        if not out.strip(): return {'error': {'message': 'Invalid login credentials'}}
        return {'data': {'user': {'id': out.strip(), 'email': op['email']}}}
    if kind == 'updatepw':
        run_sql(None, "update auth.users set encrypted_password = crypt(%s, gen_salt('bf')) where id=%s;" % (dq(op['password']), dq(op['user'])), as_admin=True)
        return {'data': {}}
    if kind == 'admin_sql':
        out, err = run_sql(None, op['sql'], as_admin=True)
        return {'data': out, 'error': err and {'message': err}}
    t = op.get('table')
    if kind == 'select':
        where = (' where ' + ' and '.join((('%s in (%s)' % (ident(k), ','.join(dq(x) for x in v) or 'null')) if isinstance(v, list) else '%s = %s' % (ident(k), dq(v))) for k, v in op['eq'])) if op.get('eq') else ''
        sel = ','.join(ident(c.strip()) for c in op['cols'].split(',')) if op.get('cols') else '*'
        sql = "select coalesce(json_agg(x),'[]') from (select %s from public.%s%s offset %d limit %d) x;" % (sel, ident(t), where, op.get('from', 0), op.get('to', 999) - op.get('from', 0) + 1)
        out, err = run_sql(u, sql)
        return {'data': json.loads(out) if out else [], 'error': err and {'message': err}}
    if kind in ('insert', 'upsert'):
        rows = op['rows'] if isinstance(op['rows'], list) else [op['rows']]
        cols = sorted({k for r in rows for k in r})
        cl = ','.join(ident(c) for c in cols)
        sql = "insert into public.%s (%s) select %s from json_populate_recordset(null::public.%s, %s::json)" % (ident(t), cl, cl, ident(t), dq(json.dumps(rows)))
        if kind == 'upsert':
            conf = op.get('onConflict') or ('match_id' if t == 'match_rooms' else 'id')
            if op.get('ignoreDuplicates'):
                sql += " on conflict (%s) do nothing" % ident(conf)
            else:
                sql += " on conflict (%s) do update set %s" % (ident(conf), ','.join('%s=excluded.%s' % (ident(c), ident(c)) for c in cols if c != conf))
        out, err = run_sql(u, sql + ';')
        return {'data': None, 'error': err and {'message': err}}
    if kind == 'update':
        cols = sorted(op['values'])
        cl = ','.join(ident(c) for c in cols)
        where = ' and '.join((('%s in (%s)' % (ident(k), ','.join(dq(x) for x in v) or 'null')) if isinstance(v, list) else '%s = %s' % (ident(k), dq(v))) for k, v in op['eq'])
        sql = "update public.%s set (%s) = (select %s from json_populate_record(null::public.%s, %s::json)) where %s;" % (ident(t), cl, cl, ident(t), dq(json.dumps(op['values'])), where)
        if len(cols) == 1: sql = sql.replace('set (%s) = (select %s' % (cl, cl), 'set %s = (select %s' % (cl, cl))
        out, err = run_sql(u, sql)
        return {'data': None, 'error': err and {'message': err}}
    if kind == 'delete':
        where = ' and '.join((('%s in (%s)' % (ident(k), ','.join(dq(x) for x in v) or 'null')) if isinstance(v, list) else '%s = %s' % (ident(k), dq(v))) for k, v in op['eq'])
        out, err = run_sql(u, "delete from public.%s where %s;" % (ident(t), where))
        return {'data': None, 'error': err and {'message': err}}
    if kind == 'rpc':
        args = op.get('args') or {}
        parts = []
        for k, v in args.items():
            ty = RPC_TYPES[k]
            val = json.dumps(v) if ty == 'jsonb' else (str(v).lower() if ty == 'boolean' else ('{' + ','.join(str(x) for x in v) + '}' if ty.endswith('[]') else v))
            parts.append('%s => %s::%s' % (k, dq(val), ty))
        out, err = run_sql(u, "select to_json(public.%s(%s));" % (ident(op['fn']), ','.join(parts)))
        return {'data': json.loads(out) if out else None, 'error': err and {'message': err}}
    return {'error': {'message': 'bad op'}}

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        root = HTML if os.path.isdir(HTML) else os.path.dirname(HTML)
        path = self.path.split('?')[0]
        f = os.path.normpath(os.path.join(root, path.lstrip('/'))) if path != '/' else os.path.join(root, 'index.html')
        if os.path.isdir(HTML) is False and path == '/': f = HTML
        if not f.startswith(root) or not os.path.isfile(f):
            self.send_response(404); self.end_headers(); return
        ct = {'.html':'text/html; charset=utf-8','.js':'application/javascript','.webmanifest':'application/manifest+json','.png':'image/png'}.get(os.path.splitext(f)[1],'application/octet-stream')
        body = open(f, 'rb').read()
        self.send_response(200); self.send_header('Content-Type', ct); self.end_headers(); self.wfile.write(body)
    def do_POST(self):
        n = int(self.headers['Content-Length']); op = json.loads(self.rfile.read(n))
        res = handle(op)
        b = json.dumps(res).encode()
        self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(b)

ThreadingHTTPServer(('127.0.0.1', 8765), H).serve_forever()
