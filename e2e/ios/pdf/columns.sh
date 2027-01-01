#!/bin/bash
# Run from the repository root with Node 22 and the macOS SDK.
set -eo pipefail
layout=apps/mobile/modules/still-pdf/ios/StatementLayout.swift
cat "$layout" e2e/ios/pdf/columns.swift | swift - | node --import tsx -e '
const assert = require("node:assert/strict");
const {previewStatement} = require("./packages/statement-parser/src");
const pages = require("fs").readFileSync(0,"utf8").split("===END===");
assert.equal(pages.length,3);
assert.doesNotMatch(pages[1], /Rewards|3\.99|109\.00|Credit Limit/);
const [bank,card] = pages.slice(0,2).map(page=>previewStatement("pdf",page).draft);
assert.deepEqual(bank.transactions.map(t=>t.amount),[-1000,2000]);
assert.equal(bank.statement.closingBalance,51000);
assert.deepEqual(card.transactions.map(t=>[t.date,t.amount]),[["2026-12-01",-1000]]);
assert.equal(card.statement.minimumPayment,500);
assert.equal(card.statement.closingBalance,-11000);
console.log("PDFKit bank and card column checks passed");
'
