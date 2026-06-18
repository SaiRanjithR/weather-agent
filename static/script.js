// Generate a unique Session ID on load
let sessionId = generateUUID();
let sessionCreated = false;
const userId = "user";
const messagesContainer = document.getElementById('messages-container');
const chatForm = document.getElementById('chat-form');
const userInput = document.getElementById('user-input');
const clearBtn = document.getElementById('clear-btn');
const sendBtn = document.getElementById('send-btn');

function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

// Clear Chat logic
clearBtn.addEventListener('click', () => {
    sessionId = generateUUID();
    sessionCreated = false;
    messagesContainer.innerHTML = `
        <div class="message agent-message">
            <div class="message-bubble">
                Chat cleared! Hello! I'm your Weather Assistant. How can I help you today?
            </div>
        </div>
    `;
});

// Chat Submit logic
chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = userInput.value.trim();
    if (!message) return;

    // Clear input
    userInput.value = '';
    userInput.disabled = true;
    sendBtn.disabled = true;

    // Render User Message
    appendMessage(message, 'user');

    // Render Typing Indicator
    const typingIndicator = appendTypingIndicator();

    try {
        // Automatically create session on server if it's new
        if (!sessionCreated) {
            const createSessionResponse = await fetch(`/apps/app/users/${userId}/sessions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ sessionId: sessionId })
            });
            if (!createSessionResponse.ok) {
                throw new Error(`Failed to initialize session on server: ${createSessionResponse.status}`);
            }
            sessionCreated = true;
        }

        const response = await fetch('/run_sse', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                userId: userId,
                sessionId: sessionId,
                appName: "app",
                streaming: true,
                newMessage: {
                    role: 'user',
                    parts: [{ text: message }]
                }
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP Error ${response.status}`);
        }

        // Remove typing indicator
        removeElement(typingIndicator);

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let currentAgentBubble = null;

        while (true) {
            const { value, done } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop(); // save incomplete line

            for (const line of lines) {
                const cleanLine = line.trim();
                if (!cleanLine) continue;

                if (cleanLine.startsWith('data: ')) {
                    const dataStr = cleanLine.slice(6).trim();
                    if (dataStr === '[DONE]') continue;

                    try {
                        const event = JSON.parse(dataStr);
                        
                        // Check if event has content parts
                        if (event.content && event.content.parts) {
                            for (const part of event.content.parts) {
                                // 1. Render Normal Agent Text
                                if (part.text && !part.thought) {
                                    if (!currentAgentBubble) {
                                        currentAgentBubble = createAgentBubble();
                                    }
                                    currentAgentBubble.innerText += part.text;
                                    scrollToBottom();
                                }

                                // 2. Render Tool Call (Optional, adds great hackathon visual feedback)
                                if (part.functionCall) {
                                    // Reset active text bubble so new text goes in a new bubble
                                    currentAgentBubble = null;
                                    const toolName = part.functionCall.name;
                                    const args = JSON.stringify(part.functionCall.args);
                                    appendToolBox(`🔧 Running tool: ${toolName}(${args})`);
                                }

                                // 3. Render Tool Response
                                if (part.functionResponse) {
                                    currentAgentBubble = null;
                                    const toolName = part.functionResponse.name;
                                    const responseStr = JSON.stringify(part.functionResponse.response);
                                    appendToolBox(`✅ Tool Response: ${responseStr}`);
                                }
                            }
                        }
                    } catch (err) {
                        console.error('Failed to parse SSE line:', dataStr, err);
                    }
                }
            }
        }
    } catch (error) {
        console.error('Run failed:', error);
        removeElement(typingIndicator);
        appendMessage(`Sorry, an error occurred: ${error.message}. Please check your connection and API key quota.`, 'agent');
    } finally {
        userInput.disabled = false;
        sendBtn.disabled = false;
        userInput.focus();
    }
});

function appendMessage(text, sender) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', `${sender}-message`);
    
    const bubbleDiv = document.createElement('div');
    bubbleDiv.classList.add('message-bubble');
    bubbleDiv.innerText = text;
    
    msgDiv.appendChild(bubbleDiv);
    messagesContainer.appendChild(msgDiv);
    scrollToBottom();
    return msgDiv;
}

function createAgentBubble() {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', 'agent-message');
    
    const bubbleDiv = document.createElement('div');
    bubbleDiv.classList.add('message-bubble');
    
    msgDiv.appendChild(bubbleDiv);
    messagesContainer.appendChild(msgDiv);
    return bubbleDiv;
}

function appendToolBox(text) {
    const box = document.createElement('div');
    box.classList.add('tool-call-box');
    box.innerHTML = `<span class="icon">⚙️</span> <span>${text}</span>`;
    messagesContainer.appendChild(box);
    scrollToBottom();
}

function appendTypingIndicator() {
    const box = document.createElement('div');
    box.classList.add('typing-indicator-box');
    box.innerHTML = `
        <div class="typing-indicator">
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
            <span class="typing-dot"></span>
        </div>
    `;
    messagesContainer.appendChild(box);
    scrollToBottom();
    return box;
}

function removeElement(el) {
    if (el && el.parentNode) {
        el.parentNode.removeChild(el);
    }
}

function scrollToBottom() {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}
