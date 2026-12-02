#!/bin/bash
cd /home/claude/online/test
cp /home/claude/online/arenaboard-online.html /home/claude/online/site/index.html
B=/usr/lib/postgresql/16/bin
pg_isready -h /tmp -p 54329 >/dev/null 2>&1 || { rm -f /tmp/pgdata/postmaster.pid; su pgtest -c "$B/pg_ctl -D /tmp/pgdata -o '-k /tmp -p 54329' -l /tmp/pg.log start" >/dev/null 2>&1; sleep 2; }
pkill -f bridge.py; sleep 0.5
psql -h /tmp -p 54329 -U postgres -q -c "drop database if exists sbt" -c "create database sbt" >/dev/null 2>&1
psql -h /tmp -p 54329 -U postgres -d sbt -q -f /tmp/fake_supabase.sql >/dev/null 2>&1
psql -h /tmp -p 54329 -U postgres -d sbt -q -v ON_ERROR_STOP=1 -f ../supabase/schema.sql 2>&1 | grep -v NOTICE
(DB=sbt python3 bridge.py /home/claude/online/site > /tmp/bridge.log 2>&1 &)
sleep 1
timeout 1500 python3 -u e2e.py 2>&1 | grep -v -E "agent-proxy|connect_rejected|Allowed domains|For details|^- |^$"
