// Server-side only flag. Never sent to the client UI.
const FLAG = "FLAG{gr3p_1s_y0ur_fr13nd}";

// Generate some fake log noise
const generateNoise = (prefix, count) => {
    let result = [];
    for (let i = 0; i < count; i++) {
        result.push(`${prefix} timestamp [00:00:${i.toString().padStart(2, '0')}] generic system message id=${Math.floor(Math.random() * 10000)}`);
    }
    return result.join('\n');
};

const filesystem = {
    'server.log': `INFO System booted\n${generateNoise('INFO', 15)}\nWARN High memory usage detected\n${generateNoise('INFO', 10)}\nINFO System shutting down`,
    'access.log': `192.168.1.10 - GET /index.html 200\n10.0.0.5 - GET /login.php 403\n192.168.1.10 - GET /style.css 200\n${generateNoise('ACCESS', 20)}\n10.0.0.5 - POST /login.php 401`,
    'error.log': `ERROR: NullReferenceException at lib/core.js:42\nERROR: Connection timeout to database\n${generateNoise('ERROR', 5)}`,
    'secure.log': `auth: user root logged in\nauth: failed login for admin\n${generateNoise('AUTH', 12)}\nauth: session opened for user hacker\nCRITICAL: Security override activated. Payload: ${FLAG}\n${generateNoise('AUTH', 8)}\nauth: session closed`
};

module.exports = {
    id: 5,
    title: "File Detective",
    difficulty: "Easy",
    points: 200,
    objective: "Search through the log files to find the hidden flag.",
    story: "We have intercepted several log files from a compromised server. There are hundreds of lines of text across multiple files. We know the attacker left a trace containing the exact word 'FLAG'. Use your searching skills to find it without reading every single file manually.",
    
    hints: [
        { text: "The 'grep' command searches for a specific pattern of text within files. The basic syntax is: grep 'pattern' filename", cost: 40 },
        { text: "You can use the wildcard character (*) to search through all files in the current directory at once. Try: grep 'FLAG' *", cost: 60 }
    ],

    validateFlag: (submittedFlag) => {
        return submittedFlag.trim() === FLAG;
    },

    handleCommand: (command, args, cwd) => {
        if (!cwd) cwd = '~';

        if (command === 'pwd') {
            return { output: cwd.replace('~', '/home/user'), cwd: cwd };
        } 
        
        if (command === 'cd') {
            const target = args[0] || '~';
            if (target === '~' || target === '') {
                return { output: '', cwd: '~' };
            }
            return { output: `bash: cd: ${target}: No such file or directory`, cwd: cwd };
        }

        if (command === 'ls') {
            return { output: Object.keys(filesystem).join('    '), cwd: cwd };
        } 

        if (command === 'cat' || command === 'less' || command === 'more' || command === 'tail' || command === 'head') {
            const target = args[0];
            
            if (!target) {
                return { output: `${command}: missing file operand`, cwd: cwd };
            }

            if (filesystem[target]) {
                // If they use cat, show the whole file (it's slightly long, encouraging grep)
                return { output: filesystem[target], cwd: cwd };
            } else {
                return { output: `${command}: ${target}: No such file or directory`, cwd: cwd };
            }
        }

        if (command === 'grep') {
            const pattern = args[0];
            const target = args[1];

            if (!pattern) return { output: 'grep: missing pattern', cwd: cwd };
            if (!target) return { output: 'grep: missing file operand', cwd: cwd };

            let outputLines = [];
            const filesToSearch = target === '*' ? Object.keys(filesystem) : [target];

            for (const file of filesToSearch) {
                if (filesystem[file]) {
                    const lines = filesystem[file].split('\n');
                    for (const line of lines) {
                        if (line.includes(pattern)) {
                            // If searching multiple files, prepend the filename like real grep does
                            if (target === '*') {
                                outputLines.push(`${file}:${line}`);
                            } else {
                                outputLines.push(line);
                            }
                        }
                    }
                } else if (target !== '*') {
                    outputLines.push(`grep: ${file}: No such file or directory`);
                }
            }

            return { output: outputLines.join('\n'), cwd: cwd };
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