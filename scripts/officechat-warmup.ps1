# Run after Ollama starts. Loads the same context size used by the game.
$ErrorActionPreference = "Stop"
$payload = @{
    model = "qwen3:4b"
    messages = @()
    stream = $false
    think = $false
    keep_alive = "20m"
    options = @{ num_ctx = 2048 }
} | ConvertTo-Json -Depth 4
$reply = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/chat" -Method Post -Body $payload -ContentType "application/json" -TimeoutSec 360
if (!$reply.done) { throw "Qwen3 did not finish loading" }
(Invoke-RestMethod "http://127.0.0.1:11434/api/ps").models | Select-Object name, size, size_vram
