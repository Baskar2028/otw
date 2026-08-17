// Server-side only flag. Never sent to the client UI.
const FLAG = "FLAG{b4s364_d3c0d1ng_m4st3r}";

// The message encoded in Base64
const decodedMessage = `[DECRYPTED TRANSMISSION]\nOperative, excellent work breaking the encoding.\nYour flag is: ${FLAG}\n[END TRANSMISSION]`;
const encodedMessage = Buffer.from(decodedMessage).toString('base64');

module.exports = {
    id: 8,
    title: "The Encoded Message",
    difficulty: "Medium",
    points: 300,
    objective: "Decode the contents of the intercepted transmission.",
    story: "We managed to intercept a file moving across the network, but the contents look like complete gibberish. However, the string of random letters and numbers ending in an '=' sign is a huge clue. The data isn't encrypted, it's just 'encoded'. Decode it to read the message.",
    
    hints: [
        { text: "The text you see is encoded using Base64, a common way to safely transmit data across networks.", cost: 50 },
        { text: "You can decode base64 in Linux using the 'base64' command with the decode flag (-d). Try: base64 -d filename", cost: 75 }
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
            return { output: 'transmission.txt', cwd: cwd };
        } 

        // Handle standard cat, and also simulate Linux pipes (e.g., cat transmission.txt | base64 -d)
        if (command === 'cat' || command === 'less') {
            const target = args[0];
            if (!target) return { output: `${command}: missing file operand`, cwd: cwd };

            if (target === 'transmission.txt') {
                // Check if the user is trying to pipe the output to base64
                if (args.includes('|')) {
                    const pipeIndex = args.indexOf('|');
                    const nextCommand = args[pipeIndex + 1];
                    const nextFlag = args[pipeIndex + 2];

                    if (nextCommand === 'base64' && (nextFlag === '-d' || nextFlag === '--decode')) {
                        return { output: decodedMessage, cwd: cwd };
                    } else if (nextCommand) {
                        return { output: `bash: ${nextCommand}: command not found or not supported in this simulation`, cwd: cwd };
                    } else {
                        return { output: `bash: syntax error near unexpected token '|'`, cwd: cwd };
                    }
                }

                // If no pipe, just output the encoded text
                return { output: encodedMessage, cwd: cwd };
            } else {
                return { output: `${command}: ${target}: No such file or directory`, cwd: cwd };
            }
        }

        if (command === 'base64') {
            const flag = args[0];
            const target = args[1];

            // Some players might do `base64 filename` which encodes it again, let's strictly handle decode
            if (flag === '-d' || flag === '--decode') {
                if (!target) {
                    return { output: 'base64: missing file operand', cwd: cwd };
                }
                
                if (target === 'transmission.txt') {
                    return { output: decodedMessage, cwd: cwd };
                } else {
                    return { output: `base64: ${target}: No such file or directory`, cwd: cwd };
                }
            } else if (flag && !flag.startsWith('-')) {
                // Player forgot -d and tried to encode the file
                if (flag === 'transmission.txt') {
                    // Re-encoding the base64 string just for fun realism
                    return { output: Buffer.from(encodedMessage).toString('base64'), cwd: cwd };
                }
                return { output: `base64: ${flag}: No such file or directory`, cwd: cwd };
            } else {
                return { output: 'base64: invalid option or missing operand\nTry: base64 -d <filename>', cwd: cwd };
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