// Server-side only flag. Never sent to the client UI.
const FLAG = "FLAG{c4t_1s_0ut_0f_th3_b4g}";

module.exports = {
    id: 4,
    title: "Read the Message",
    difficulty: "Easy",
    points: 150,
    objective: "Read the contents of the 'message.txt' file to find the flag.",
    story: "Up until now, you've been looking at the outside of files. Now it's time to look inside. We intercepted a file named 'message.txt' on this server. Read its contents to extract the flag.",
    
    hints: [
        { text: "In Linux, you can print the contents of a file to the screen using the 'cat' (concatenate) command.", cost: 35 },
        { text: "Try typing 'cat message.txt' and pressing enter.", cost: 50 }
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
            return { output: 'message.txt    notes.txt', cwd: cwd };
        } 

        if (command === 'cat' || command === 'less' || command === 'more') {
            const target = args[0];
            
            if (!target) {
                return { output: `${command}: missing file operand`, cwd: cwd };
            }

            if (target === 'message.txt') {
                return { 
                    output: `URGENT MESSAGE TO ALL OPERATIVES:\n\nThe new access code for the sector 7 mainframe is:\n${FLAG}\n\nDestroy this message after reading.`, 
                    cwd: cwd 
                };
            } else if (target === 'notes.txt') {
                return { 
                    output: `Grocery list:\n- Milk\n- Bread\n- Coffee\n- More Coffee`, 
                    cwd: cwd 
                };
            } else {
                return { output: `${command}: ${target}: No such file or directory`, cwd: cwd };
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