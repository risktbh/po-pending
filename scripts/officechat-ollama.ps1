# Windows portable runtime. Run in its own terminal before starting the native API.
$ErrorActionPreference = "Stop"
$tools = Join-Path $PSScriptRoot "../localtools"
$runtime = Join-Path $tools "ollama/ollama.exe"
if (!(Test-Path -LiteralPath $runtime)) { throw "Portable Ollama missing. See docs/AI_CONFIGURATION.md." }
$env:OLLAMA_HOST = "127.0.0.1:11434"
$env:OLLAMA_MODELS = (Resolve-Path (Join-Path $tools "ollama-models")).Path
$env:OLLAMA_NO_CLOUD = "1"
$env:OLLAMA_NUM_PARALLEL = "1"
$env:OLLAMA_CONTEXT_LENGTH = "2048"
$env:OLLAMA_MAX_LOADED_MODELS = "1"
& $runtime serve
exit $LASTEXITCODE
