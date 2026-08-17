// Server-side only flag. Never sent to the client UI.
const FLAG = "FLAG{t3rm1n4l_m4st3r_4ch13v3d}";

const decodedMessage = `[SYSTEM ROOT UNLOCKED]\nCONGRATULATIONS OPERATIVE!\nYou have successfully navigated the system.\nThe final master flag is: ${FLAG}\n[END OF LINE]`;
const encodedMessage = Buffer.from(decodedMessage).toString('base64');

// Generate realistic log noise
const generateNoise = (prefix, count) => {
    let result = [];
    for (let i = 0; i < count; i++) {
        result.push(`${prefix} [00:00:${i.toString().padStart(2, '0')}] generic system process id=${Math.floor(Math.random() * 10000)}`);
    }
    return result.join('\n');
};

// Simulated virtual filesystem structure
const directories = {
    '~': ['.hidden_logs', 'backup', 'documents'],
    '~/.hidden_logs': ['auth.log', 'sys.log', 'trace.log'],
    '~/backup': ['system_core', 'user_data'],
    '~/backup/system_core': ['final.enc', 'config.bak'],
    '~/backup/user_data': ['profile.dat'],
    '~/documents': ['welcome.txt']
};

const fileContents = {
    '~/.hidden_logs/auth.log': `auth: user login\nauth: root failed\n${generateNoise('AUTH', 15)}`,
    '~/.hidden_logs/sys.log': `[INFO] Booting system\n[INFO] Loading kernel\n${generateNoise('SYS', 20)}`,
    '~/.hidden_logs/trace.log': `${generateNoise('TRACE', 5)}\n[CRITICAL] System lockdown initiated.\n[CRITICAL] Master key relocated to secure vault.\n[INFO] KEY_LOCATION_UPDATE: ~/backup/system_core/final.enc\n${generateNoise('TRACE', 8)}`,
    '~/backup/system_core/final.enc': encodedMessage,
    '~/backup/system_core/config.bak': 'DEBUG=false\nPORT=443\nSSL=true',
    '~/backup/user_data/profile.dat': 'User: admin\nTheme: dark',
    '~/documents/welcome.txt': 'Welcome to the Sempo Secure Server.\nIf you are reading this, the lockdown has begun.\nGood luck.'
};

// Auto-populate files into directory lists if missing
for (const filePath of Object.keys(fileContents)) {
    const parts = filePath.split('/');
    const fileName = parts.pop();
    const dirPath = parts.join('/');
    if (directories[dirPath] && !directories[dirPath].includes(fileName)) {
        directories[dirPath].push(fileName);
    }
}

// Helper to resolve paths
function resolvePath(cwd, target) {
    if (!target || target === '~') return '~';
    if (target.startsWith('~')) return target; 
    if (target.startsWith('/home/user')) return target.replace('/home/user', '~');

    let currentParts = cwd === '~' ? ['~'] : cwd.split('/');
    let targetParts = target.split('/');

    for (let part of targetParts) {
        if (part === '' || part === '.') continue;
        if (part === '..') {
            if (currentParts.length > 1) currentParts.pop();
        } else {
            currentParts.push(part);
        }
    }
    return currentParts.join('/');
}

module.exports = {
    id: 10,
    title: "FINAL MISSION: The Master Key",
    difficulty: "Medium",
    points: 500,
    objective: "Combine all your skills to find and decrypt the final master flag.",
    story: "This is it. The system is in full lockdown mode. We know the administrator left a trail of clues before the lockdown finished. Look for hidden logs in your home directory, search them for the key's location, navigate there, and decode the final master key. Prove you have mastered the terminal.",
    
    hints: [
        { text: "Step 1: Use 'ls -la' to find hidden directories. Then 'cd' into it.", cost: 50 },
        { text: "Step 2: Use 'grep' on the log files to search for 'KEY_LOCATION' to find where the final file is stored.", cost: 75 },
        { text: "Step 3: Navigate to the location found in the logs, and use 'base64 -d filename' to decode the final flag.", cost: 100 }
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
            const newPath = resolvePath(cwd, target);

            if (directories[newPath]) {
                return { output: '', cwd: newPath };
            } else if (fileContents[newPath]) {
                return { output: `bash: cd: ${target}: Not a directory`, cwd: cwd };
            } else {
                return { output: `bash: cd: ${target}: No such file or directory`, cwd: cwd };
            }
        }

        if (command === 'ls') {
            const showHidden = args.some(arg => arg.includes('a'));
            
            if (directories[cwd]) {
                let items = [...directories[cwd]];
                
                if (showHidden) {
                    items.unshift('.', '..');
                } else {
                    items = items.filter(item => !item.startsWith('.'));
                }

                const isLong = args.some(arg => arg.includes('l'));
                if (isLong) {
                    const outputLines = items.map(item => {
                        const isDir = directories[`${cwd === '~' ? '~' : cwd}/${item}`] !== undefined || item === '.' || item === '..';
                        const perms = isDir ? 'drwxr-xr-x' : '-rw-r--r--';
                        const size = isDir ? '4096' : '1024';
                        return `${perms} 1 user user ${size} Oct 12 12:00 ${item}`;
                    });
                    return { output: outputLines.join('\n'), cwd: cwd };
                } else {
                    return { output: items.join('    '), cwd: cwd };
                }
            }
            return { output: '', cwd: cwd };
        } 

        if (command === 'cat' || command === 'less') {
            const target = args[0];
            if (!target) return { output: `${command}: missing file operand`, cwd: cwd };

            const targetPath = resolvePath(cwd, target);
            
            if (directories[targetPath]) {
                return { output: `${command}: ${target}: Is a directory`, cwd: cwd };
            } else if (fileContents[targetPath]) {
                // Support piping cat directly to base64
                if (args.includes('|')) {
                    const pipeIndex = args.indexOf('|');
                    const nextCommand = args[pipeIndex + 1];
                    const nextFlag = args[pipeIndex + 2];

                    if (nextCommand === 'base64' && (nextFlag === '-d' || nextFlag === '--decode')) {
                        if (targetPath.includes('final.enc')) {
                            return { output: decodedMessage, cwd: cwd };
                        } else {
                            return { output: Buffer.from(fileContents[targetPath]).toString('base64'), cwd: cwd }; // Random files just output garbled base64 if decoded
                        }
                    }
                }
                return { output: fileContents[targetPath], cwd: cwd };
            } else {
                return { output: `${command}: ${target}: No such file or directory`, cwd: cwd };
            }
        }

        if (command === 'grep') {
            const pattern = args[0];
            let target = args[1];

            if (!pattern) return { output: 'grep: missing pattern', cwd: cwd };
            if (!target) return { output: 'grep: missing file operand', cwd: cwd };

            let outputLines = [];
            let filesToSearch = [];

            if (target === '*') {
                if (directories[cwd]) {
                    filesToSearch = directories[cwd].filter(item => fileContents[`${cwd === '~' ? '~' : cwd}/${item}`]);
                }
            } else {
                filesToSearch = [target];
            }

            for (const file of filesToSearch) {
                const targetPath = resolvePath(cwd, file);
                if (fileContents[targetPath]) {
                    const lines = fileContents[targetPath].split('\n');
                    for (const line of lines) {
                        if (line.includes(pattern)) {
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

        if (command === 'find') {
            let searchTarget = '.';
            let nameFlagIndex = args.indexOf('-name');
            let filename = null;

            if (args.length > 0 && args[0] !== '-name') {
                searchTarget = args[0];
            }

            if (nameFlagIndex !== -1 && args.length > nameFlagIndex + 1) {
                filename = args[nameFlagIndex + 1].replace(/['"]/g, '');
            }

            let basePath = searchTarget === '.' ? cwd : resolvePath(cwd, searchTarget);

            if (!directories[basePath] && !fileContents[basePath]) {
                return { output: `find: ‘${searchTarget}’: No such file or directory`, cwd: cwd };
            }

            let results = [];
            const allPaths = [...Object.keys(directories), ...Object.keys(fileContents)];
            
            for (let p of allPaths) {
                if (p.startsWith(basePath) && p !== basePath) {
                    let relativePath = searchTarget === '.' ? 
                                       './' + p.substring(basePath.length).replace(/^\//, '') : 
                                       p; 
                    
                    relativePath = relativePath.replace('//', '/');

                    if (filename) {
                        const parts = p.split('/');
                        const currentFilename = parts[parts.length - 1];
                        if (currentFilename === filename) {
                            results.push(relativePath);
                        }
                    } else {
                        results.push(relativePath);
                    }
                }
            }
            return { output: results.join('\n'), cwd: cwd };
        }

        if (command === 'base64') {
            const flag = args[0];
            const target = args[1];

            if (flag === '-d' || flag === '--decode') {
                if (!target) return { output: 'base64: missing file operand', cwd: cwd };
                
                const targetPath = resolvePath(cwd, target);
                
                if (fileContents[targetPath]) {
                    if (targetPath.includes('final.enc')) {
                        return { output: decodedMessage, cwd: cwd };
                    } else {
                        return { output: `base64: invalid input`, cwd: cwd };
                    }
                } else {
                    return { output: `base64: ${target}: No such file or directory`, cwd: cwd };
                }
            } else {
                return { output: 'base64: invalid option or missing operand\nTry: base64 -d <filename>', cwd: cwd };
            }
        }

        if (command === 'whoami') {
            return { output: 'user', cwd: cwd };
        }

        return { 
            output: `bash: ${command}: command not found`, 
            cwd: cwd 
        };
    }
};