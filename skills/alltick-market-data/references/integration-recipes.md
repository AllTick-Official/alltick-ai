# Integration recipes

Each pair shows a one-shot EURUSD quote and a bounded trade subscription.
For another market select both prefixes from [routing](symbols-and-routing.md).
Load credentials from a secret manager. Keep transport logging off and catch errors at the application boundary.
Serialize operations per credential. Inspect returned rows before using them.
For continuous feeds see [heartbeat and resubscription](websocket.md).
These short samples close before the first heartbeat.

## Python 3.11+

Install requests and websockets (asyncio API). Run the functions under a boundary that reports only a fixed error category.

~~~python
import asyncio, json, os, uuid
from urllib.parse import urlencode
import requests
from websockets.asyncio.client import connect

key = os.environ["ALLTICK_API_KEY"]
symbols = {"symbol_list": [{"code": "EURUSD"}]}

def quote():
    try:
        r = requests.post("https://quote.alltick.co/quote-b-api/v1/quote",
            headers={"X-API-Key": key}, timeout=8, allow_redirects=False,
            json={"trace": str(uuid.uuid4()), "data": symbols})
        if r.status_code == 200:
            payload = r.json()
            if payload.get("ret") == 200:
                return payload["data"]["tick_list"]
    except (requests.RequestException, ValueError, KeyError):
        pass
    raise RuntimeError("Quote failed")

async def trade():
    uri = "wss://quote.alltick.co/quote-b-ws-api?" + urlencode({"token": key})
    try:
        async with asyncio.timeout(8), connect(uri, close_timeout=1) as ws:
            await ws.send(json.dumps(dict(cmd_id=22004, seq_id=1,
                trace=str(uuid.uuid4()), data=symbols)))
            async for raw in ws:
                msg = json.loads(raw)
                if msg["cmd_id"] == 22005 and msg.get("ret") != 200:
                    break
                if msg["cmd_id"] == 22998:
                    return msg["data"]
    except Exception:
        pass
    raise RuntimeError("No trade received")

if __name__ == "__main__":
    try:
        print("Quote rows", len(quote()))
        print("Trade received", asyncio.run(trade()) is not None)
    except Exception:
        raise SystemExit("Market data unavailable") from None
~~~

## TypeScript / Node 22.4+

Save as example.mts. Run with a TypeScript runner or use node --experimental-strip-types example.mts on Node 22.6+.

~~~ts
const key = process.env.ALLTICK_API_KEY
if (!key) throw Error("Missing credential")
const data = {symbol_list: [{code: "EURUSD"}]}

async function quote() {
  const r = await fetch("https://quote.alltick.co/quote-b-api/v1/quote", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
    headers: {"X-API-Key": key!, "Content-Type": "application/json"},
    body: JSON.stringify({trace: crypto.randomUUID(), data})
  })
  if (!r.ok) throw Error("HTTP failure")
  const payload = await r.json()
  if (payload.ret !== 200) throw Error("Quote rejected")
  return payload.data.tick_list
}

function trade() {
  return new Promise<unknown>((resolve, reject) => {
    const ws = new WebSocket("wss://quote.alltick.co/quote-b-ws-api?token=" + encodeURIComponent(key!))
    const timer = setTimeout(() => finish(), 8000)
    function finish(row?: unknown) {
      clearTimeout(timer)
      ws.close()
      if (row == null) reject(Error("No trade received"))
      else resolve(row)
    }
    ws.onopen = () => ws.send(JSON.stringify({cmd_id: 22004, seq_id: 1, trace: crypto.randomUUID(), data}))
    ws.onerror = ws.onclose = () => finish()
    ws.onmessage = event => {
      try {
        const msg = JSON.parse(event.data)
        if (msg.cmd_id === 22005 && msg.ret !== 200) finish()
        if (msg.cmd_id === 22998) finish(msg.data)
      } catch { finish() }
    }
  })
}

try {
  console.log("Quote rows", (await quote()).length)
  console.log("Trade received", (await trade()) != null)
} catch {
  console.error("Market data unavailable")
  process.exitCode = 1
}
~~~

## Go

Use github.com/gorilla/websocket. Return generic failures to callers and keep raw network errors private.

~~~go
package main

import (
 "bytes"
 "crypto/rand"
 "encoding/hex"
 "encoding/json"
 "errors"
 "fmt"
 "net/http"
 "net/url"
 "os"
 "time"
 "github.com/gorilla/websocket"
)

var failed = errors.New("market data unavailable")
var symbols = map[string]any{"symbol_list": []map[string]string{{"code":"EURUSD"}}}

func trace() string {
 var b [16]byte
 rand.Read(b[:])
 return hex.EncodeToString(b[:])
}

func Quote() (json.RawMessage, error) {
 key := os.Getenv("ALLTICK_API_KEY")
 if key == "" { return nil, failed }
 body, _ := json.Marshal(map[string]any{"trace":trace(), "data":symbols})
 req, _ := http.NewRequest("POST","https://quote.alltick.co/quote-b-api/v1/quote",bytes.NewReader(body))
 req.Header.Set("X-API-Key",key)
 req.Header.Set("Content-Type","application/json")
 client := http.Client{Timeout:8*time.Second, CheckRedirect:func(*http.Request,[]*http.Request) error{return http.ErrUseLastResponse}}
 r, err := client.Do(req)
 if err != nil { return nil, failed }
 defer r.Body.Close()
 var v struct { Ret int; Data json.RawMessage }
 if r.StatusCode != 200 || json.NewDecoder(r.Body).Decode(&v)!=nil || v.Ret!=200 { return nil, failed }
 return v.Data,nil
}

func Trade() (json.RawMessage,error) {
 key := os.Getenv("ALLTICK_API_KEY")
 if key == "" { return nil, failed }
 dialer := websocket.Dialer{HandshakeTimeout:4*time.Second}
 ws,_,err := dialer.Dial("wss://quote.alltick.co/quote-b-ws-api?token="+url.QueryEscape(key),nil)
 if err != nil { return nil,failed }
 defer ws.Close()
 deadline := time.Now().Add(4*time.Second)
 ws.SetReadDeadline(deadline)
 ws.SetWriteDeadline(deadline)
 if ws.WriteJSON(map[string]any{"cmd_id":22004,"seq_id":1,"trace":trace(),"data":symbols})!=nil { return nil,failed }
 for {
  var msg struct { Cmd int `json:"cmd_id"`; Ret int; Data json.RawMessage }
  if ws.ReadJSON(&msg)!=nil || (msg.Cmd==22005 && msg.Ret!=200) { return nil,failed }
  if msg.Cmd==22998 { return msg.Data,nil }
 }
}

func main() {
 if _, err := Quote(); err != nil { fmt.Println("Quote unavailable"); return }
 fmt.Println("Quote received")
 if _, err := Trade(); err != nil { fmt.Println("Trade unavailable"); return }
 fmt.Println("Trade received")
}
~~~
