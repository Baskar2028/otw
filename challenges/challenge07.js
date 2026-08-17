// Server-side only flag. Never sent to the client UI.
const FLAG = "FLAG{p3rm1ss10n_gr4nt3d}";

module.exports = {
    id: 7,
    title: "Permission Denied",
    difficulty: "Medium",
    points: 300,
    objective: "Understand Linux file permissions and modify them to read the classified file.",
    story: "You have found a highly sensitive file named 'classified.dat'. However, the system administrator has locked it down. You currently do not have the necessary permissions to read it. Inspect the file's permissions and modify them so you can access the contents.",
    
    hints: [
        { text: "Use 'ls -l' to view detailed file permissions. The first column shows read (r), write (w), and execute (x) rights.", cost: 50 },
        { text: "The 'chmod' command is used to change file permissions. To add read permission for a file, you can use: chmod +r filename", cost: 75 }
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
            const isLong = args.some(arg => arg.includes('l'));
            if (isLong) {
                // Show classified.dat without read permissions (--w------- or 200)
                return { 
                    output: `--w------- 1 user user 2048 Oct 12 10:00 classified.dat\n-rw-r--r-- 1 user user  420 Oct 11 11:10 public_notes.txt`, 
                    cwd: cwd 
                };
            } else {
                return { output: 'classified.dat    public_notes.txt', cwd: cwd };
            }
        } 

        if (command === 'cat' || command === 'less' || command === 'head' || command === 'tail') {
            const target = args[0];
            if (!target) return { output: `${command}: missing file operand`, cwd: cwd };

            if (target === 'classified.dat') {
                return { output: `${command}: ${target}: Permission denied`, cwd: cwd };
            } else if (target === 'public_notes.txt') {
                return { output: 'Meeting at 10 AM.\nBring coffee.', cwd: cwd };
            } else {
                return { output: `${command}: ${target}: No such file or directory`, cwd: cwd };
            }
        }

        if (command === 'chmod') {
            const mode = args[0];
            const target = args[1];

            if (!mode || !target) {
                return { output: 'chmod: missing operand\nTry: chmod <permissions> <filename>', cwd: cwd };
            }

            if (target !== 'classified.dat') {
                if (target === 'public_notes.txt') {
                    return { output: 'Permissions updated.', cwd: cwd };
                }
                return { output: `chmod: cannot access '${target}': No such file or directory`, cwd: cwd };
            }

            // Check if the player added read permission
            // Valid beginner formats: +r, u+r, a+r, or numeric formats like 400, 600, 644, 777
            let hasReadPermission = false;
            
            const symbolicModes = ['+r', 'u+r', 'a+r', 'g+r', 'o+r'];
            
            if (symbolicModes.includes(mode)) {
                hasReadPermission = true;
            } else if (/^[4-7][0-7]{2}$/.test(mode)) {
                // Numeric modes: Check if the user bit (first digit) includes read (4)
                // 4 (read), 5 (read+execute), 6 (read+write), 7 (read+write+execute)
                const userBit = parseInt(mode[0], 10);
                if ((userBit & 4) === 4) {
                    hasReadPermission = true;
                }
            }

            if (hasReadPermission) {
                // We bypass needing them to type 'cat' again to keep the server stateless per challenge.
                return { 
                    output: `Permissions updated successfully.\n[System Auto-Read Triggered]:\n\n=== CLASSIFIED SECRETS ===\nWell done, operative. The flag is:\n${FLAG}\n==========================`, 
                    cwd: cwd 
                };
            } else {
                return { 
                    output: `Permissions updated. However, you still do not have read access.\nHint: Use +r or a numeric mode that includes 4 (e.g., 644).`, 
                    cwd: cwd 
                };
            }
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