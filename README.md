# intrudr — autonomous security agent

Grey-box pentest guided by your source, findings mapped to file/line, patches you approve, re-verified until secured. Your code never leaves your machine — only distilled context is streamed.

## Install
    npm i -g @intrudr/cli

## Use
    intrudr login                     # store your IntrudR API key (Hunter+)
    intrudr scan  https://your-app.com
    intrudr secure https://your-app.com   # scan → map → patch → re-verify
    intrudr status <scanId>

## Privacy
Source file contents never leave your machine except the single file being patched (sent only to fix it) and grep snippets used to locate a finding. Secret values are never sent — the scan manifest carries counts and names only.
