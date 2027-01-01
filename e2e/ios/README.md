# Native journey

Use a disposable checkout, a fresh English iPhone simulator and synthetic data only. The UI test takes screenshots. Never target a real user session. The API and in-memory repository exercise the real controllers and financial engine. The auth provider and model are doubles.

1. Install dependencies with Node 22 and pnpm. From the root start `NODE_ENV=test TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx e2e/ios/server.cjs`. Restart between runs.
2. In the disposable copy only, replace the HTTPS check for the Supabase URL in `apps/mobile/src/auth/client.ts` with an exact match for `http://127.0.0.1:3987`. Set EXPO_PUBLIC_SUPABASE_URL to that address, EXPO_PUBLIC_SUPABASE_ANON_KEY to `synthetic` and EXPO_PUBLIC_API_URL to `http://127.0.0.1:3988`. Do not copy any production environment files.
3. From apps/mobile run `pnpm exec expo run:ios --device` and choose the clean simulator. Leave Metro running and dismiss any development overlay. Use the standard simulator signature for Keychain.
4. From this directory generate an independent UI test project with `ruby project.rb` (requires the xcodeproj gem). Run the following with the simulator UDID in SIM_ID.

```sh
TEST_RUNNER_STILL_SYNTHETIC_UI=1 xcodebuild test -project Review.xcodeproj -scheme Review \
  -destination "platform=iOS Simulator,id=$SIM_ID" -parallel-testing-enabled NO
```

Check the XCTest result for one pass and zero skips. Attachments show welcome, conversation, goal, allocation and dashboard. If a password prompt interrupts the test, dismiss it and restart using a clean simulator. Use a future goal date if running after May 2028.

For Files verification, add one synthetic supported PDF and CSV to On My iPhone. Select both using the paperclip, verify type and balances, choose an account and approve both reviews. Check Money → Import history, compare original bytes and check the app container for remaining copies. Parser and cleanup failure cases also run under `pnpm test`.
