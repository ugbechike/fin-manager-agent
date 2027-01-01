---
name: mobile-module
description: Engineering workflow for mobile module.
---

# Mobile Module

Read AGENTS.md first.

Create a feature module in apps/mobile/src/features with screens/components/hooks/services. Keep routes thin, domain calculations outside UI, shared design tokens, accessible labels, explicit loading/errors and empty states. Validate data with shared contracts and generated API client. Never persist financial data to unencrypted local storage.

Keep handwritten code files under 200 lines and report actual verification.

Keep statement extraction local. Disable extra picker copies, release only proven temporary imports or object URLs in finally, and clear raw state on every exit. Require renewed review after edits. Never introduce file uploads or a remote parser fallback.
