import { useState, useEffect, useRef, useCallback } from 'react'

function App() {
    const [inputText, setInputText] = useState('');
    const [outputText, setOutputText] = useState('');
    const [status, setStatus] = useState(null); // null, 'loading', 'ready', 'processing', 'error'
    const [progress, setProgress] = useState([]); // [{ file: '...', progress: 0 }]
    const [mode, setMode] = useState('summarize'); // 'summarize' or 'translate_fr'

    const worker = useRef(null);

    // Initialize Worker
    useEffect(() => {
        if (!worker.current) {
            worker.current = new Worker(new URL('./worker.js', import.meta.url), {
                type: 'module'
            });
        }

        const onMessage = (e) => {
            const { status: msgStatus, output, error, file, progress: msgProgress, name } = e.data;

            switch (msgStatus) {
                case 'progress':
                    if (file) {
                        // Update progress for specific file
                        setProgress(prev => {
                            const existing = prev.find(p => p.file === file);
                            if (existing) {
                                return prev.map(p => p.file === file ? { ...p, progress: msgProgress } : p);
                            } else {
                                return [...prev, { file, progress: msgProgress, name }];
                            }
                        });
                        setStatus('loading');
                    }
                    break;

                case 'done': // Model loaded (sometimes sent depending on pipeline)
                    // status handled via completion of first run or explicit ready
                    break;

                case 'ready': // If we implemented a content-loaded signal
                    setStatus('ready');
                    setProgress([]);
                    break;

                case 'complete':
                    setOutputText(output);
                    setStatus('ready');
                    break;

                case 'error':
                    console.error(error);
                    setStatus('error');
                    alert("AI Error: " + error);
                    break;
            }
        };

        worker.current.addEventListener('message', onMessage);
        return () => worker.current.removeEventListener('message', onMessage);
    }, []);

    const handleRun = () => {
        if (!inputText.trim()) return;
        setStatus('processing');
        setOutputText('');
        worker.current.postMessage({
            text: inputText,
            type: mode
        });
    };

    const isLoading = status === 'loading';
    const isProcessing = status === 'processing';

    return (
        <div className="container">
            <h1>✨ AI Text-to-Text</h1>

            <div className="card">
                <textarea
                    placeholder="Enter your text here..."
                    value={inputText}
                    onChange={e => setInputText(e.target.value)}
                    disabled={isProcessing}
                />

                <div className="controls">
                    <div className="select-wrapper">
                        <select value={mode} onChange={e => setMode(e.target.value)} disabled={isProcessing}>
                            <option value="summarize">Summarize</option>
                            <option value="translate_fr">Translate to French</option>
                        </select>
                    </div>

                    <button onClick={handleRun} disabled={isProcessing || !inputText.trim()}>
                        {isProcessing ? 'Processing...' : 'Generate'}
                    </button>
                </div>
            </div>

            {/* Progress Indicators for Model Download */}
            {isLoading && (
                <div className="card" style={{ padding: '1rem' }}>
                    <p className="status-text">Downloading AI Model (Happens only once)...</p>
                    {progress.map((p, i) => (
                        <div key={i} style={{ marginBottom: '0.5rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                                <span>{p.file}</span>
                                <span>{Math.round(p.progress || 0)}%</span>
                            </div>
                            <div className="progress-bar-container">
                                <div
                                    className="progress-bar-fill"
                                    style={{ width: `${p.progress || 0}%` }}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Output Area */}
            {outputText && (
                <div className="card">
                    <h3>Result:</h3>
                    <div className="result-area">
                        {outputText}
                    </div>
                </div>
            )}

            {status === 'error' && <p style={{ color: 'red', textAlign: 'center' }}>An error occurred. Check console.</p>}
        </div>
    )
}

export default App
