document.addEventListener('DOMContentLoaded', () => {

    const terminalInput =
        document.getElementById('terminalInput');

    const terminalOutput =
        document.getElementById('terminalOutput');

    const termPrompt =
        document.getElementById('termPrompt');

    const terminalContainer =
        document.getElementById('terminalContainer');

    // State
    let cwd = '~';

    // Keep terminal focused when clicking inside the container
    terminalContainer.addEventListener('click', () => {

        const selection =
            window.getSelection();

        if (
            selection.toString().length === 0 &&
            !terminalInput.disabled
        ) {
            terminalInput.focus();
        }
    });

    // Handle command submission
    terminalInput.addEventListener(
        'keydown',
        async (e) => {

            if (e.key !== 'Enter') return;

            if (terminalInput.disabled) return;

            const rawInput =
                terminalInput.value.trim();

            terminalInput.value = '';

            if (!rawInput) return;

            // Check competition status before executing
            try {

                const stateResponse =
                    await fetch(
                        '/api/player/state'
                    );

                if (stateResponse.ok) {

                    const state =
                        await stateResponse.json();

                    if (
                        state.competitionStatus === 'paused'
                    ) {

                        appendOutput(
                            'Competition is currently paused. Terminal access is disabled.',
                            'term-result error'
                        );

                        terminalInput.disabled =
                            true;

                        terminalInput.placeholder =
                            'Competition is currently paused...';

                        return;
                    }
                }

            } catch (err) {

                console.error(
                    'Unable to check competition status:',
                    err
                );
            }

            // Echo the command
            appendOutput(
                `${termPrompt.textContent} ${rawInput}`,
                'term-command'
            );

            // Handle clear locally
            if (
                rawInput.toLowerCase() === 'clear'
            ) {

                terminalOutput.innerHTML = '';

                scrollToBottom();

                return;
            }

            // Parse command and arguments
            const parts =
                rawInput.match(
                    /(?:[^\s"']+|"[^"]*"|'[^']*')+/g
                ) || [];

            if (parts.length === 0) return;

            const command =
                parts[0].toLowerCase();

            const args =
                parts
                    .slice(1)
                    .map(
                        arg =>
                            arg.replace(
                                /^["']|["']$/g,
                                ''
                            )
                    );

            // Disable input while waiting
            terminalInput.disabled = true;

            try {

                const response =
                    await fetch(
                        '/api/terminal/execute',
                        {
                            method: 'POST',
                            headers: {
                                'Content-Type':
                                    'application/json'
                            },
                            body: JSON.stringify({
                                command,
                                args,
                                cwd
                            })
                        }
                    );

                const data =
                    await response.json();

                // Print server output
                if (
                    data.output !== undefined &&
                    data.output !== ''
                ) {

                    const output =
                        data.output.toLowerCase();

                    const isError =
                        output.startsWith('error') ||
                        output.includes(
                            'command not found'
                        ) ||
                        output.includes(
                            'permission denied'
                        ) ||
                        output.includes(
                            'competition is currently paused'
                        );

                    appendOutput(
                        data.output,
                        isError
                            ? 'term-result error'
                            : 'term-result'
                    );
                }

                // Update current working directory
                if (
                    data.cwd !== undefined
                ) {

                    cwd = data.cwd;

                    termPrompt.textContent =
                        `user@sempo:${cwd}$`;
                }

            } catch (err) {

                console.error(
                    'Terminal Execution Error:',
                    err
                );

                appendOutput(
                    'Error: Unable to communicate with the secure server.',
                    'term-result error'
                );

            } finally {

                // Check competition status again
                try {

                    const stateResponse =
                        await fetch(
                            '/api/player/state'
                        );

                    if (
                        stateResponse.ok
                    ) {

                        const state =
                            await stateResponse.json();

                        if (
                            state.competitionStatus === 'paused'
                        ) {

                            terminalInput.disabled =
                                true;

                            terminalInput.placeholder =
                                'Competition is currently paused...';

                        } else {

                            terminalInput.disabled =
                                false;

                            terminalInput.placeholder =
                                '';

                            terminalInput.focus();
                        }
                    }

                } catch (err) {

                    console.error(
                        'Unable to refresh competition status:',
                        err
                    );
                }

                scrollToBottom();
            }
        }
    );

    // Helper to safely append text
    function appendOutput(
        text,
        className
    ) {

        const line =
            document.createElement('div');

        line.className =
            `term-line ${className}`;

        line.textContent =
            text;

        terminalOutput.appendChild(line);
    }

    // Helper to keep terminal scrolled
    function scrollToBottom() {

        terminalContainer.scrollTop =
            terminalContainer.scrollHeight;
    }
});