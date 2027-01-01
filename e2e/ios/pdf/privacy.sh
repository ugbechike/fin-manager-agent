#!/bin/bash
set -euo pipefail
native=apps/mobile/modules/still-pdf/ios
cat "$native"/{VisiblePage,StatementPrivacy}.swift e2e/ios/pdf/privacy.swift | swift -
