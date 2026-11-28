import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport } from '../src/lib/report.js';
test('bug report keeps reproduction and plain-text preview content', () => {
 const report = buildReport({type:'bug',title:'Search & PDF #1',description:'<script>alert(1)</script>',steps:'1. Search',expected:'A result',client:'Codex'});
 assert.equal(report.title,'[Bug] Search & PDF #1');
 assert.match(report.markdown, /<script>alert/);
 assert.match(report.body,/Steps to reproduce/);
 assert.match(report.body,/MCP client: Codex/);
});
test('ideas omit stale bug fields and empty environment', () => {
 const report = buildReport({type:'idea',title:' New tool ',description:'An idea',steps:'Stale steps',expected:'Stale expected'});
 assert.equal(report.title,'[Feature] New tool');
 assert.doesNotMatch(report.body,/Steps to reproduce|Stale|Environment/);
 assert.match(report.body,/What would you like to see/);
});
