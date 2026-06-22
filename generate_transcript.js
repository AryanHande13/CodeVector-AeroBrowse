import fs from 'fs';
import path from 'path';

// Paths specific to this conversation session
const LOGS_FILE_PATH = 'C:/Users/asus/.gemini/antigravity-ide/brain/51071795-d25a-4aeb-a6dd-22adcf79008c/.system_generated/logs/transcript.jsonl';
const OUTPUT_MD_PATH = path.resolve('AI_CHAT_LOG.md');

function cleanUserContent(content) {
  if (!content) return '';
  // Strip out metadata tags if they exist to keep it focused on the messages
  let clean = content;
  
  // Remove USER_REQUEST tags but keep content inside
  clean = clean.replace(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/g, '$1');
  
  // Remove ADDITIONAL_METADATA and other system context blocks
  clean = clean.replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/g, '');
  clean = clean.replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/g, '');
  
  return clean.trim();
}

function generateMarkdown() {
  console.log('Reading raw conversation logs...');
  
  if (!fs.existsSync(LOGS_FILE_PATH)) {
    console.error(`Logs file not found at: ${LOGS_FILE_PATH}`);
    process.exit(1);
  }
  
  const rawContent = fs.readFileSync(LOGS_FILE_PATH, 'utf8');
  const lines = rawContent.split('\n').filter(line => line.trim().length > 0);
  
  let markdown = `# AI Pair Programming Chat Log - AeroBrowse\n\n`;
  markdown += `This document contains the complete, chronological pair-programming transcript between the applicant (**Aryan Hande**) and the AI Assistant during the CodeVector Take-Home Task.\n\n`;
  markdown += `---\n\n`;
  
  let messageCount = 0;

  for (const line of lines) {
    try {
      const step = JSON.parse(line);
      
      // Parse User messages
      if (step.type === 'USER_INPUT' && step.content) {
        const userMsg = cleanUserContent(step.content);
        if (userMsg.length > 0) {
          markdown += `### 👤 User\n\n`;
          markdown += `${userMsg}\n\n`;
          markdown += `---\n\n`;
          messageCount++;
        }
      }
      
      // Parse Assistant messages
      // Only include modeled text planner responses containing the actual responses sent to the user
      if (step.source === 'MODEL' && step.type === 'PLANNER_RESPONSE' && step.content) {
        let assistantMsg = step.content.trim();
        // Skip purely internal thinking steps that don't output text to the user
        if (assistantMsg.length > 0 && !assistantMsg.startsWith('**')) {
          markdown += `### 🤖 Assistant\n\n`;
          markdown += `${assistantMsg}\n\n`;
          markdown += `---\n\n`;
          messageCount++;
        }
      }
    } catch (err) {
      // Ignore parsing errors for malformed lines
    }
  }

  fs.writeFileSync(OUTPUT_MD_PATH, markdown, 'utf8');
  console.log(`Successfully generated markdown chat log with ${messageCount} dialogue steps!`);
  console.log(`Saved to: ${OUTPUT_MD_PATH}`);
}

generateMarkdown();
