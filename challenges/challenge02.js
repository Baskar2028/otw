// Server-side only flag. Never sent to the client UI.
const FLAG = "FLAG{dir_hopper_99}";

module.exports = {
    id: 2,
    title: "Navigation",
    difficulty: "Very Easy",
    points: 100,
    objective: "Navigate through the directories to find the hidden flag.",
    story: "Now that you know how to list files, you need to learn how to move around. The target has buried their tracks deep inside nested folders. Use your navigation skills to dig through the 'documents' directory and locate the flag.",
    
    hints: [
        { text: "The 'cd' command (Change Directory) is used to move into folders. Type 'ls' to see available folders, then type 'cd foldername'.", cost: 25 },
        { text: "You can go back up one directory level by typing 'cd ..'", cost: 50 }
    ],

    validateFlag: (submittedFlag) => {
        return submittedFlag.trim() === FLAG;
    },

    handleCommand: (command, args, cwd) => {
        // Ensure cwd is initialized to home if somehow missing
        if (!cwd) cwd = '~';

        if (command === 'pwd') {
            const absolutePath = cwd.replace('~', '/home/user');
            return { output: absolutePath, cwd: cwd };
        } 
        
        if (command === 'ls') {
            if (cwd === '~') {
                return { output: 'documents    public_html', cwd: cwd };
            } else if (cwd === '~/documents') {
                return { output: 'confidential    work_notes.txt', cwd: cwd };
            } else if (cwd === '~/documents/confidential') {
                return { output: `${FLAG}    top_secret.dat`, cwd: cwd };
            } else if (cwd === '~/public_html') {
                return { output: 'index.html    images', cwd: cwd };
            } else {
                return { output: '', cwd: cwd };
            }
        } 
        
        if (command === 'cd') {
            const target = args[0] || '~';

            // Return home
            if (target === '~' || target === '') {
                return { output: '', cwd: '~' };
            }

            // Go up a directory
            if (target === '..') {
                if (cwd === '~') {
                    return { output: 'bash: cd: ..: Permission denied', cwd: cwd };
                }
                const parts = cwd.split('/');
                parts.pop();
                return { output: '', cwd: parts.join('/') || '~' };
            }

            // Simple relative navigation simulation
            if (cwd === '~') {
                if (target === 'documents') return { output: '', cwd: '~/documents' };
                if (target === 'public_html') return { output: '', cwd: '~/public_html' };
                if (target === 'documents/confidential') return { output: '', cwd: '~/documents/confidential' };
            } else if (cwd === '~/documents') {
                if (target === 'confidential') return { output: '', cwd: '~/documents/confidential' };
            }

            // Catch-all for invalid directories
            return { output: `bash: cd: ${target}: No such file or directory`, cwd: cwd };
        }

        if (command === 'whoami') {
            return { output: 'user', cwd: cwd };
        }

        // Restrict commands
        return { 
            output: `bash: ${command}: command not found (or not required for this mission)`, 
            cwd: cwd 
        };
    }
};