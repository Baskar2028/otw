// Server-side only flag. Never sent to the client UI.
const FLAG = "FLAG{init_success}";

module.exports = {
    id: 1,
    title: "First Contact",
    difficulty: "Very Easy",
    points: 100,
    objective: "Identify your current location and list the files in your directory.",
    story: "Welcome, Operative. You have successfully established a connection to the Sempo secure server. Your first task is simple: figure out where you are in the system, and see what files are lying around in your current directory. For this first exercise, the flag you are looking for is actually the name of a file.",
    
    hints: [
        { text: "The command 'pwd' stands for Print Working Directory. It tells you where you currently are.", cost: 25 },
        { text: "The command 'ls' is used to list files in your current directory. Type 'ls' and press enter.", cost: 50 }
    ],

    validateFlag: (submittedFlag) => {
        // Only validated on the server
        return submittedFlag.trim() === FLAG;
    },

    handleCommand: (command, args, cwd) => {
        // Simulated Filesystem State for Mission 1
        
        if (command === 'pwd') {
            return { 
                output: '/home/user', 
                cwd: cwd 
            };
        } 
        
        if (command === 'ls') {
            // We output the flag directly as a file name so they don't need 'cat' yet.
            return { 
                output: `readme.txt    ${FLAG}`, 
                cwd: cwd 
            };
        } 
        
        if (command === 'whoami') {
            return { 
                output: 'user', 
                cwd: cwd 
            };
        }

        // Restrict other commands to teach focused concepts
        return { 
            output: `bash: ${command}: command not found (or not required for this mission)`, 
            cwd: cwd 
        };
    }
};