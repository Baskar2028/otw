// Server-side only flag. Never sent to the client UI.
const FLAG = "FLAG{sh3rl0ck_h0lm3s_1n_th3_t3rm1n4l}";

// Simulated virtual filesystem structure
const directories = {
    '~': ['.investigation', 'vault'],
    '~/.investigation': [],
    '~/vault': ['sector1', 'sector4', 'sector7'],
    '~/vault/sector1': ['trash'],
    '~/vault/sector4': ['empty_dir'],
    '~/vault/sector7': ['archives'],
    '~/vault/sector7/archives': []
};

const fileContents = {
    '~/.investigation/syslog1.log': '[INFO] System boot sequence initiated\n[INFO] Loading kernel modules\n[WARN] High memory usage detected in swap',
    '~/.investigation/syslog2.log': '[INFO] User admin logged in\n[INFO] Executing routine maintenance\n[CRITICAL] Security breach detected! Backup data securely stored in vault. Look for filename: "blackbox.dat"',
    '~/.investigation/syslog3.log': '[INFO] Network interface eth0 up\n[INFO] Established connection to 192.168.1.55',
    '~/vault/sector1/trash/old_notes.txt': 'Remember to buy milk.\nCall the boss at 5 PM.',
    '~/vault/sector7/archives/blackbox.dat': `[ENCRYPTED DATA CONTAINER]\nDecryption successful. Recovered asset:\n${FLAG}`
};

// Auto-populate files into directory lists
for (const filePath of Object.keys(fileContents)) {
    const parts = filePath.split('/');
    const fileName = parts.pop();
    const dirPath = parts.join('/');
    if (!directories[dirPath]) directories[dirPath] = [];
    directories[dirPath].push(fileName);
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
    id: 9,
    title: "The Investigation",
    difficulty: "Medium",
    points: 400,
    objective: "Follow the clues using multiple Linux commands to track down the flag.",
    story: "A malicious actor was here. They tried to hide their tracks, but we know they left logs in a hidden folder in this home directory. You need to find those logs, search them for a 'CRITICAL' error, and use that clue to track down the hidden data file somewhere in the 'vault' directory.",
    
    hints: [
        { text: "Step 1: Start by looking for hidden directories using 'ls -la' in your home folder.", cost: 50 },
        { text: "Step 2: Go into the hidden directory, and use 'grep CRITICAL *' to search all logs for the clue.", cost: 75 },
        { text: "Step 3: Go to the vault directory (cd ~/vault) and use the 'find' command to locate the exact filename mentioned in the log.", cost: 75 }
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
                    // Filter out hidden files/folders if -a is not used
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
                if (p.startsWith(basePath) && p !== basePath) { // Exclude the root basepath if we just want children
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

        if (command === 'whoami') {
            return { output: 'user', cwd: cwd };
        }

        return { 
            output: `bash: ${command}: command not found`, 
            cwd: cwd 
        };
    }
};