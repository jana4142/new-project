import { pipeline, env } from '@xenova/transformers';

// Skip local model checks since we are running in the browser
env.allowLocalModels = false;
env.useBrowserCache = false;

class PipelineSingleton {
    static task = 'text2text-generation';
    static model = 'Xenova/flan-t5-small';
    static instance = null;

    static async getInstance(progress_callback = null) {
        if (this.instance === null) {
            this.instance = await pipeline(this.task, this.model, { progress_callback });
        }
        return this.instance;
    }
}

// Listen for messages from the main thread
self.addEventListener('message', async (event) => {
    const { text, type } = event.data;

    try {
        let output;
        let p = await PipelineSingleton.getInstance(x => {
            self.postMessage({ status: 'progress', ...x });
        });

        if (type === 'summarize') {
            output = await p(text, {
                max_new_tokens: 100,
                task_specific_params: {
                    task: 'summarization' // T5 handles this via prefix usually, but explicit params help
                }
            });
        } else if (type === 'translate_fr') {
            // T5 typically uses "translate English to French: ..."
            output = await p(`translate English to French: ${text}`, {
                max_new_tokens: 100,
            });
        } else {
            // Default passthrough or plain generation
            output = await p(text, { max_new_tokens: 100 });
        }

        // Output format from transformers.js is usually [{ generated_text: "..." }]
        self.postMessage({
            status: 'complete',
            output: output[0]?.generated_text || "Error generating text"
        });

    } catch (e) {
        self.postMessage({ status: 'error', error: e.toString() });
    }
});
