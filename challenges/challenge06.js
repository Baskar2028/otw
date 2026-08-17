// Server-side only flag. Never sent to the client UI.
const FLAG = "FLAG{h1d3_4nd_s33k_m4st3r}";

// Simulated virtual filesystem structure
const directories = {
    '~': ['archive', 'backup', 'projects'],
    '~/archive': ['2024', '2025'],
    '~/archive/2024': ['old_logs.tar.gz'],
    '~/archive/2025': ['Q1_report.pdf'],
    '~/backup': ['db_dump.sql', 'config.bak'],
    '~/projects': ['alpha', 'beta', 'gamma'],
    '~/projects/alpha': ['main.c', 'Makefile'],
    '~/projects/beta': ['index.html', 'style.css'],
    '~/projects/gamma': ['deep_folder'],
    '~/projects/gamma/deep_folder': ['secret.txt']
};

const fileContents = {
    '~/archive/2024/old_logs.tar.gz': '<binary data>',
    '~/archive/2025/Q1_report.pdf': '<pdf format data>',
    '~/backup/db_dump.sql': 'INSERT INTO users VALUES ("admin", "hash123");',
    '~/backup/config.bak': 'DEBUG=true\nPORT=8080',
    '~/projects/alpha/main.c': '#include <stdio.h>\nint main() { return 0; }',
    '~/projects/alpha/Makefile': 'all: main.c\n\tgcc main.c',
    '~/projects/beta/index.html': '<html><body>Hello World</body></html>',
    '~/projects/beta/style.css': 'body { background: #000; }',
    '~/projects/gamma/deep_folder/secret.txt': `Excellent searching skills. Your flag is:\n${FLAG}`
};

// Helper to resolve paths like "cd projects/gamma" or "cd .."
function resolvePath(cwd, target) {
    if (!target || target === '~') return '~';
    if (target.startsWith('~')) return target; // Absolute path from home

    let currentParts = cwd === '~' ? ['~'] : cwd.split('/');
    let targetParts = target.split('/');

    for (let part of targetParts) {
        if (part === '' || part === '.') continue;
        if (part === '..') {
            if (currentParts.length > 1) currentParts.pop(); // Go up, but not above ~
        } else {
            currentParts.push(part);
        }
    }
    return currentParts.join('/');
}

module.exports = {
    id: 6,
    title: "Find It",
    difficulty: "Easy/Medium",
    points: 250,
    objective: "Locate the 'secret.txt' file hidden somewhere in the directory tree.",
    story: "The server is cluttered with folders and files. We know there is a file named 'secret.txt' hidden somewhere in the 'projects' or 'archive' directories. Navigating folder by folder would take too long. You need to use a tool to search the filesystem structure.",
    
    hints: [
        { text: "The 'find' command searches for files within a directory tree. Try typing: find .", cost: 50 },
        { text: "You can tell 'find' to look for a specific filename by using the -name flag. Try: find . -name secret.txt", cost: 75 }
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
            if (directories[cwd]) {
                return { output: directories[cwd].join('    '), cwd: cwd };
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

        if (command === 'find') {
            // Simplified find implementation
            let searchTarget = '.';
            let nameFlagIndex = args.indexOf('-name');
            let filename = null;

            if (args.length > 0 && args[0] !== '-name') {
                searchTarget = args[0];
            }

            if (nameFlagIndex !== -1 && args.length > nameFlagIndex + 1) {
                filename = args[nameFlagIndex + 1].replace(/['"]/g, ''); // strip quotes
            }

            // Determine the base path for searching
            let basePath = searchTarget === '.' ? cwd : resolvePath(cwd, searchTarget);

            if (!directories[basePath] && !fileContents[basePath]) {
                return { output: `find: ‘${searchTarget}’: No such file or directory`, cwd: cwd };
            }

            let results = [];

            // Traverse all known files and directories to find matches
            const allPaths = [...Object.keys(directories), ...Object.keys(fileContents)];
            
            for (let p of allPaths) {
                if (p.startsWith(basePath)) {
                    let relativePath = searchTarget === '.' ? 
                                       './' + p.substring(basePath.length).replace(/^\//, '') : 
                                       p; // Display absolute-like if they provided a path
                    
                    if (relativePath === './') relativePath = '.';

                    // Clean up formatting
                    relativePath = relativePath.replace('//', '/');

                    if (filename) {
                        // If -name is used, check if the basename matches
                        const parts = p.split('/');
                        const currentFilename = parts[parts.length - 1];
                        if (currentFilename === filename) {
                            results.push(relativePath);
                        }
                    } else {
                        // If no -name, just list everything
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
            output: `bash: ${command}: command not found (or not required for this mission)`, 
            cwd: cwd 
        };
    }
};