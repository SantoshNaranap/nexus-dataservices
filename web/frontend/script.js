const chatContainer = document.getElementById('chatContainer');
const chatForm = document.getElementById('chatForm');
const userInput = document.getElementById('userInput');
const sendBtn = document.getElementById('sendBtn');
const statusEl = document.getElementById('status');
const mcpFlow = document.getElementById('mcpFlow');
const responseTimer = document.getElementById('responseTimer');

let conversationHistory = [];
let isLoading = false;
let startTime = 0;
let timerInterval = null;

// Check server health on load
async function checkHealth() {
    try {
        const response = await fetch('/api/health');
        const data = await response.json();

        if (data.status === 'ok' && data.mcpConnected) {
            const sourcesText = data.sources.join(' + ');
            updateStatus('connected', `Connected • ${sourcesText} • ${data.tools.length} tools`);
        } else {
            updateStatus('disconnected', 'Disconnected');
        }
    } catch (error) {
        updateStatus('disconnected', 'Server offline');
        console.error('Health check failed:', error);
    }
}

function updateStatus(status, text) {
    statusEl.className = `status ${status === 'disconnected' ? 'disconnected' : ''}`;
    statusEl.querySelector('.status-text').textContent = text;
}

// Config panel toggle
function toggleConfig() {
    const panel = document.getElementById('configPanel');
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
}

// Save configuration for all data sources
async function saveConfig() {
    const accessKeyId = document.getElementById('awsAccessKey').value.trim();
    const secretAccessKey = document.getElementById('awsSecretKey').value.trim();
    const region = document.getElementById('awsRegion').value.trim() || 'us-east-1';

    // Validate S3 credentials
    if (!accessKeyId || !secretAccessKey) {
        alert('Please enter AWS Access Key ID and Secret Access Key');
        return;
    }

    // Show loading state
    const saveBtn = event.target;
    const originalText = saveBtn.textContent;
    saveBtn.disabled = true;
    saveBtn.textContent = '⏳ Updating...';

    try {
        // Send credentials to backend
        const response = await fetch('/api/config/s3', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                accessKeyId,
                secretAccessKey,
                region
            })
        });

        const result = await response.json();

        if (response.ok && result.success) {
            alert(`✅ S3 credentials updated successfully!\n\nS3 Connected: ${result.s3Connected ? 'Yes' : 'No'}\nTotal Tools: ${result.totalTools}`);
            toggleConfig();

            // Refresh health check to update status
            checkHealth();
        } else {
            alert(`❌ Failed to update S3 credentials:\n${result.error || 'Unknown error'}`);
        }
    } catch (error) {
        alert(`❌ Error updating S3 credentials:\n${error.message}`);
        console.error('Error:', error);
    } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = originalText;
    }
}

// Make functions globally available
window.toggleConfig = toggleConfig;
window.saveConfig = saveConfig;

// Auto-resize textarea
userInput.addEventListener('input', function() {
    this.style.height = 'auto';
    this.style.height = Math.min(this.scrollHeight, 120) + 'px';
});

// Handle form submission
chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = userInput.value.trim();

    if (!message || isLoading) return;

    await sendMessage(message);
    userInput.value = '';
    userInput.style.height = 'auto';
});

// Allow Shift+Enter for newline, Enter to submit
userInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        chatForm.dispatchEvent(new Event('submit'));
    }
});

async function sendMessage(message) {
    isLoading = true;
    sendBtn.disabled = true;

    // Remove welcome message if present
    const welcomeMsg = chatContainer.querySelector('.welcome-message');
    if (welcomeMsg) {
        welcomeMsg.remove();
    }

    // Add user message to UI
    addMessage('user', message);

    // Add user message to conversation history
    conversationHistory.push({
        role: 'user',
        content: message
    });

    // Start timer
    startTime = Date.now();
    updateTimer();
    timerInterval = setInterval(updateTimer, 100);

    // Add assistant message container for streaming
    const assistantMsgId = 'assistant-' + Date.now();
    const messageDiv = document.createElement('div');
    messageDiv.id = assistantMsgId;
    messageDiv.className = 'message assistant';

    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = '🤖';

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    contentDiv.innerHTML = '<div class="loading"><div class="loading-dot"></div><div class="loading-dot"></div><div class="loading-dot"></div></div>';

    messageDiv.appendChild(avatar);
    messageDiv.appendChild(contentDiv);
    chatContainer.appendChild(messageDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;

    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                messages: conversationHistory
            })
        });

        if (!response.ok) {
            throw new Error(`Server error: ${response.statusText}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullMessage = '';
        let toolCalls = [];

        // Remove loading indicator
        contentDiv.innerHTML = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value);
            const lines = chunk.split('\n');

            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    const data = JSON.parse(line.slice(6));

                    if (data.type === 'text') {
                        fullMessage += data.content;
                        contentDiv.innerHTML = formatMessage(fullMessage);
                        chatContainer.scrollTop = chatContainer.scrollHeight;
                    } else if (data.type === 'mcp_flow') {
                        showMCPEvent(data.stage, data.message);
                    } else if (data.type === 'mcp_tool_call') {
                        showMCPToolCall(data.tool, data.input);
                    } else if (data.type === 'mcp_tool_result') {
                        showMCPToolResult(data.tool, data.duration);
                    } else if (data.type === 'complete') {
                        toolCalls = data.toolCalls || [];
                        stopTimer(data.duration);

                        // Add tool calls display
                        if (toolCalls.length > 0) {
                            const toolCallsDiv = document.createElement('div');
                            toolCallsDiv.className = 'tool-calls';
                            toolCallsDiv.innerHTML = '<div style="font-weight: 600; margin-bottom: 8px; margin-top: 12px;">🔧 MCP Tools Used:</div>';

                            toolCalls.forEach(call => {
                                const toolDiv = document.createElement('div');
                                toolDiv.className = 'tool-call';

                                // Add source badge
                                const sourceIcon = call.source === 'mysql' ? '🗄️' : call.source === 's3' ? '☁️' : '🔧';
                                const sourceBadge = `<span style="background: var(--primary-color); color: white; padding: 2px 8px; border-radius: 4px; font-size: 10px; margin-left: 8px;">${sourceIcon} ${call.source.toUpperCase()}</span>`;

                                toolDiv.innerHTML = `
                                    <div class="tool-name">${call.name} ${sourceBadge} <span style="color: var(--success-color); font-size: 11px;">(${call.duration}ms)</span></div>
                                    <div class="tool-input">${JSON.stringify(call.input)}</div>
                                `;
                                toolCallsDiv.appendChild(toolDiv);
                            });

                            contentDiv.appendChild(toolCallsDiv);
                        }

                        // Update conversation history
                        conversationHistory.push({
                            role: 'assistant',
                            content: fullMessage
                        });
                    } else if (data.type === 'error') {
                        throw new Error(data.error);
                    }
                }
            }
        }

    } catch (error) {
        stopTimer();
        contentDiv.innerHTML = `<div class="error-message">Error: ${error.message}</div>`;
        console.error('Error:', error);
    } finally {
        isLoading = false;
        sendBtn.disabled = false;
        userInput.focus();
    }
}

function updateTimer() {
    const elapsed = (Date.now() - startTime) / 1000;
    responseTimer.textContent = elapsed.toFixed(1) + 's';
}

function stopTimer(finalDuration) {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    if (finalDuration) {
        responseTimer.textContent = (finalDuration / 1000).toFixed(1) + 's';
    }
}

function showMCPEvent(stage, message) {
    // Highlight active step in diagram
    const steps = document.querySelectorAll('.mcp-step');
    steps.forEach(step => step.classList.remove('active'));

    if (stage === 'start') {
        steps[1]?.classList.add('active'); // Claude
    } else if (stage === 'processing') {
        steps[1]?.classList.add('active'); // Claude
    }

    // Add event to MCP flow
    addMCPEvent(message, 'mcp-flow');
}

function showMCPToolCall(tool, input) {
    const steps = document.querySelectorAll('.mcp-step');
    steps[2]?.classList.add('active'); // MCP Server
    steps[3]?.classList.add('active'); // MySQL DB

    addMCPEvent(`🔧 Calling ${tool}: ${JSON.stringify(input)}`, 'tool-call');
}

function showMCPToolResult(tool, duration) {
    addMCPEvent(`✅ ${tool} completed in ${duration}ms`, 'tool-result');
}

function addMCPEvent(message, type) {
    const eventsContainer = document.getElementById('mcpFlow');

    // Create or get events container
    let eventsDiv = eventsContainer.querySelector('.mcp-events');
    if (!eventsDiv) {
        eventsDiv = document.createElement('div');
        eventsDiv.className = 'mcp-events';
        eventsContainer.appendChild(eventsDiv);
    }

    const eventDiv = document.createElement('div');
    eventDiv.className = `mcp-event ${type}`;
    eventDiv.textContent = message;
    eventsDiv.appendChild(eventDiv);

    // Auto-scroll
    eventsDiv.scrollTop = eventsDiv.scrollHeight;

    // Remove old events (keep last 5)
    const events = eventsDiv.querySelectorAll('.mcp-event');
    if (events.length > 5) {
        events[0].remove();
    }
}

function addMessage(role, content) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;

    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = role === 'user' ? '👤' : '🤖';

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    contentDiv.innerHTML = formatMessage(content);

    messageDiv.appendChild(avatar);
    messageDiv.appendChild(contentDiv);
    chatContainer.appendChild(messageDiv);

    // Scroll to bottom
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

function formatMessage(content) {
    // Simple markdown-like formatting
    return content
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\n/g, '<br>');
}

// Function to ask example questions
function askQuestion(question) {
    userInput.value = question;
    chatForm.dispatchEvent(new Event('submit'));
}

// Make askQuestion available globally
window.askQuestion = askQuestion;

// Check health on load
checkHealth();

// Focus input on load
userInput.focus();
