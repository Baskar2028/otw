// Server-side only flag. Never sent to the client UI.
const FLAG = "FLAG{s33_th3_un533n}";

module.exports = {
    id: 3,
    title: "Hidden Secret",
    difficulty: "Easy",
    points: 150,
    objective: "Discover the hidden file in your home directory.",
    story: "Standard directory listings only show visible files. But system administrators and attackers alike often hide things right under your nose. In Linux, files that start with a dot (.) are hidden by default. Find the hidden flag file in this directory.",
    
    hints: [
        { text: "The standard 'ls' command hides files starting with a dot (.). You need to pass an 'argument' or 'flag' to ls to see them.", cost: 35 },
        { text: "Try using the command 'ls -a' (all) or 'ls -la' (long format, all) to reveal hidden files.", cost: 50 }
    ],

    validateFlag: (submittedFlag) => {
        return submittedFlag.trim() === FLAG;
    },

    handleCommand: (command, args, cwd) => {
        if (!cwd) cwd = '~';

        if (command === 'pwd') {
            const absolutePath = cwd.replace('~', '/home/user');
            return { output: absolutePath, cwd: cwd };
        } 
        
        if (command === 'cd') {
            const target = args[0] || '~';
            if (target === '~' || target === '') {
                return { output: '', cwd: '~' };
            }
            return { output: `bash: cd: ${target}: No such file or directory`, cwd: cwd };
        }

        if (command === 'ls') {
            // Check if player used a flag that reveals hidden files (-a, -al, -la)
            const showHidden = args.some(arg => arg.includes('a'));
            
            const visibleFiles = 'notes.txt    downloads    system_update.log';
            // The flag is hidden as a filename starting with a dot
            const hiddenFiles = `.    ..    .bash_history    .profile    .${FLAG}`;

            if (showHidden) {
                // If they used -l alongside -a, we can format it like a list, but a simple string is fine for this beginner level
                const isLong = args.some(arg => arg.includes('l'));
                if (isLong) {
                    return { 
                        output: `drwxr-xr-x 1 user user 4096 Oct 12 09:00 .\ndrwxr-xr-x 1 root root 4096 Oct 10 08:30 ..\n-rw------- 1 user user  128 Oct 12 09:05 .bash_history\n-rw-r--r-- 1 user user  807 Oct 12 08:00 .profile\n-rw-r--r-- 1 user user    0 Oct 12 09:15 .${FLAG}\ndrwxr-xr-x 1 user user 4096 Oct 11 14:20 downloads\n-rw-r--r-- 1 user user  420 Oct 11 11:10 notes.txt\n-rw-r--r-- 1 user user 1024 Oct 12 08:45 system_update.log`, 
                        cwd: cwd 
                    };
                } else {
                    return { output: `${hiddenFiles}    ${visibleFiles}`, cwd: cwd };
                }
            } else {
                return { output: visibleFiles, cwd: cwd };
            }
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