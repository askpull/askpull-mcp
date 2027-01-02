# askpull-mcp

[简体中文](#简体中文)

A local MCP server for [AskPull](https://askpull.app/en/mcp). It lets Claude Desktop, Cherry Studio, Cursor and any other client that starts MCP servers as a command ask Doubao, DeepSeek, Yuanbao, Qwen, Kimi, ERNIE, ChatGPT, Gemini, Perplexity, Google AI Overviews and other AI platforms. You get the answers their users see, with sources and citations.

It passes messages to AskPull's hosted server, so new platforms appear without an update. It has no dependencies and needs Node.js 18 or newer.

> Does your client support remote servers? Then skip this package, add `https://mcp.askpull.app/mcp` and sign in.

## Setup

Add this to your client's MCP settings. In Claude Desktop, that is **Settings > Developer > Edit Config**.

```json
{
  "mcpServers": {
    "askpull": {
      "command": "npx",
      "args": ["-y", "askpull-mcp"],
      "env": { "ASKPULL_KEY": "ap_..." }
    }
  }
}
```

Create a key in the [console](https://askpull.app/console#/keys) and give it a spending cap. New accounts get $0.20 of trial credit, with a daily limit shared by all trial accounts.

**Try it without an account:** leave out `ASKPULL_KEY`. The public demo key is used instead. It is free and always returns the same stored sample answers, whatever you ask.

On Windows, some clients need `"command": "cmd"` and `"args": ["/c", "npx", "-y", "askpull-mcp"]`.

## Tools

| Tools | What they do | Cost |
| --- | --- | --- |
| `platforms`, `describe_platform` | Endpoints, prices, countries and options | Free |
| `ask` | Quote a question, then collect the answers | Quotes are free, answers are [charged one by one](https://askpull.app/en/pricing) |
| `get_task`, `get_answer`, `cancel_task` | Progress, results and sources | Free |
| `questions_from_answers` | What the AI searched for and which follow-ups it suggested | Free |
| `visibility_report`, `compare_visibility`, `article_citations` | Mention and citation rates, changes over time, cited articles | Free |
| `save_report`, `saved_reports` | Keep a report's figures | Free |
| `create_monitor`, `update_monitor`, `monitors`, `monitor_runs` | Repeat questions daily or weekly within a budget | Each run costs what its answers cost |
| `data_endpoints`, `query_data`, `get_data` | Search results, page text, social posts and more | [Per lookup](https://askpull.app/en/pricing) |
| `search_sites`, `get_site_search` | Search several Chinese platforms at once | Per lookup |
| `account` | Balance and spending cap | Free |

Try: *"Ask Doubao and DeepSeek which CRM suits a team of five. Quote first."*

Paid tools refuse to run without a price limit. The server tells the model to quote first and to wait for your yes, and the spending cap on your key is the hard limit. Failed captures, refusals and missing answers are free.

## Privacy

This program sends the messages of your MCP client to `mcp.askpull.app` with your key, and nothing else. It stores nothing. Questions go on to the platforms you choose. See the [privacy policy](https://askpull.app/en/privacy).

## 简体中文

AskPull 的本地 MCP 服务。Claude Desktop、Cherry Studio、Cursor 等用命令启动 MCP 的客户端，装上后可以直接问豆包、DeepSeek、元宝、千问、Kimi、文心、ChatGPT、Gemini、Perplexity、Google AI 概览等平台，拿到用户真实看到的回答、来源和引用。

它只负责转发，工具都在 AskPull 的服务器上，平台增加后不用升级。没有依赖，需要 Node.js 18 或更新版本。

> 客户端支持远程 MCP 的，不用装这个包，直接添加 `https://mcp.askpull.app/mcp` 并登录。

把上面的 JSON 加进客户端的 MCP 设置，密钥在[控制台](https://askpull.app/console#/keys)创建，建议同时设消费上限。新账户送 $0.20 试用额度，所有试用账户共用每日总量。

**不注册也能试：** 不填 `ASKPULL_KEY`，会自动使用公开的演示密钥。它免费，不管问什么都返回同一组存好的真实样例。

可以这样说：*“问一下豆包和 DeepSeek，5 个人的团队用什么 CRM 好。先报价。”*

付费工具必须带价格上限才能运行，报价免费，采集失败、拒答和没有回答都不收费。更多说明见[中文文档](https://askpull.app/docs/mcp)。

## On Glama

[![askpull-mcp on Glama](https://glama.ai/mcp/servers/askpull/askpull-mcp/badges/score.svg)](https://glama.ai/mcp/servers/askpull/askpull-mcp)
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-askpull-askpull-mcp-db442925/badge.svg)](https://www.tensorblock.co/mcp/servers/github-askpull-askpull-mcp-db442925)


The [Glama listing](https://glama.ai/mcp/servers/askpull/askpull-mcp) shows this server's settings, source and quality score.

## Links

- [Documentation](https://askpull.app/en/docs/mcp)
- [Plugin for Claude Code, Codex and Cursor](https://github.com/askpull/askpull-plugin)
- [Python and Node clients](https://github.com/askpull/askpull)
- support@askpull.app

AskPull is not affiliated with the AI platforms or clients named here. The code is under the [MIT license](LICENSE). Using the service is covered by the [Terms of Service](https://askpull.app/en/terms).
