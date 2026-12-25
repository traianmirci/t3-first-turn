# How much room does “hola!” take?

I typed “hola!” into a local Qwen4 chat on a 16 GB Intel MacBook Pro. I waited about four minutes for the first word. The next reply started in two seconds. How much text did the model have to read before it could say hello?

I recreated a first turn using T3 Code’s public prompt formatter. With browser, device and orchestration help enabled, the formatted request used **2,191 of 4,096 tokens**. My chat-only connector has no tools. Replacing descriptions of unavailable tools with a short capability note brought the same request down to **244 tokens**, a reduction of **88.9%**.

![Of a 4,096-token window, the full T3 test prompt used 2,191 tokens (53.5%) and the chat version used 244 (6.0%).](first-turn.png)

## Reproduce the first turn

Use Node.js 24 and Git. The replay needs no npm install, T3 account or model download.

```sh
git clone https://github.com/traianmirci/t3-first-turn.git
cd t3-first-turn
node bench.mjs --fetch
node --test
```

The first command downloads two public TypeScript files from [T3 Code at the tested commit](https://github.com/pingdotgg/t3code/tree/98a435d242584e85c1053ce7996f6e0e6ed9f9c8/packages/provider-core/src/server). It verifies their SHA-256 digests before importing them. Later runs work offline with `node bench.mjs`.

The replay recomputes each input, verifies its byte count and hash, then prints **recorded** Qwen4 token counts from [sample.json](sample.json). To measure the counts independently, connect a local tokenizer as shown below.

### Count with your own model

If you already run [llama-server](https://github.com/ggml-org/llama.cpp/tree/7b923e60af99239b876f33c192b736623ab573cf/tools/server) locally, choose the port or Unix socket it listens on.

```sh
node bench.mjs --port 8080
# Or use an existing local socket
node bench.mjs --socket /path/to/llama.sock
```

These modes measure the same test strings with the server’s `/apply-template` and `/tokenize` endpoints. They can wake a sleeping model. They never request a completion. Another model or chat template can produce different counts. The benchmark reads no personal chats, T3 settings or workspace files.

## Results

All rows use the same five-byte greeting. Counts include the model’s chat template. The plain greeting with that template used 26 tokens.

| Descriptions in the first turn | Original tokens | Chat-only tokens | Tokens saved |
| --- | ---: | ---: | ---: |
| Orchestration | 1,686 | 244 | 1,442 |
| Orchestration and browser | 1,773 | 244 | 1,529 |
| Orchestration and device | 2,104 | 244 | 1,860 |
| Orchestration, browser and device | 2,191 | 244 | 1,947 |
| No T3 MCP support, control | 515 | 515 | 0 |

## How it works

[T3’s ACP formatter](https://github.com/pingdotgg/t3code/blob/98a435d242584e85c1053ce7996f6e0e6ed9f9c8/packages/provider-core/src/server/orchestrationInstructions.ts#L87-L121) can include tool guidance in the first user message. The wrapper can appear again when mode or tool settings change. A normal follow-up with unchanged settings skips the wrapper.

1. Rebuild the greeting and [runtime text](https://github.com/pingdotgg/t3code/blob/98a435d242584e85c1053ce7996f6e0e6ed9f9c8/packages/provider-core/src/server/runtimeInstructions.ts) with the pinned formatter. Join the two text blocks with a blank line.
2. Run [the chat-only transformation](chat-only.mjs), a JavaScript port of the two-block path in the Swift connector. It recognizes fixed documentation by exact digest, keeps the interaction mode and user request, and replaces the tool help with a short description of the connector. It removes the separate PR tool reference only if that section also matches.
3. Check both versions against the Swift run. The JavaScript and Swift outputs matched byte for byte across 48 combinations of mode, tool availability and tool exposure. The tests also cover changed instructions, Unicode, user markup, workspace text and follow-ups.

The control still includes runtime text. Without a recognized tool section the connector leaves the entire input alone. Updated T3 wording can therefore cause the optimization to stop applying.

## What this establishes

The token difference is a paired measurement on reconstructed inputs. The exact prompt of the original slow chat was never captured. A separate cold run with the updated connector started answering after 48.9 seconds. Model loading, memory pressure and prompt processing all influence latency. These timings do not establish a speedup factor.

The original connector implements a chat-only subset of the Agent Client Protocol (ACP). [ACP v1 expects agents to support MCP servers over stdio](https://agentclientprotocol.com/protocol/v1/session-setup). This experiment applies only to a connector that never uses tools. Removing tool instructions from a coding agent could break its work.

### Related work

[@parkgo_dev’s Qwen4 post](https://x.com/parkgo_dev/status/2130646330859196835) prompted a closer look. [T3 issue #19190](https://github.com/pingdotgg/t3code/issues/19190) describes Pi sending dozens of structured tool definitions on every request to certain gateways. [The change](https://github.com/pingdotgg/t3code/pull/18643) prevents some gateways from silently dropping calls to undeclared tools. The maintainer confirmed the behavior was intentional and closed the issue. This benchmark isolates written instructions in T3’s ACP first turn. It makes no changes to T3 or Pi.

### Reference setup

- T3 Code Nightly `0.1.16-nightly.20261211.6068`, default interaction mode, no additional workspace context, PR linking enabled, agent feedback off.
- [Huihui Qwen4-35B-A3B UD-IQ1_S](https://huggingface.co/huihui-ai/Huihui-Qwen4-35B-A3B-abliterated-GGUF/tree/cd4a6a66a2fa23be677e1fca1a415361aa894ecb/unsloth/UD-IQ1_S) on [llama.cpp](https://github.com/ggml-org/llama.cpp/tree/7b923e60af99239b876f33c192b736623ab573cf), CPU only, thinking off, special tokens enabled.
- Intel Core i7-9750H, 16 GB RAM. Built and tested with Codex assistance. This repository contains the benchmark and recorded measurements. Model weights and the private Mac app stay outside it.
