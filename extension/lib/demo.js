export function demoProfiles() {
  const records=[
    ['AI Automation Developer | n8n & Make','I build workflow automation and API integrations with n8n, Make and OpenAI.',['n8n','Make','Workflow Automation','API Integration']],
    ['AI Automation & Python Developer','Python automation, AI chatbots and API integration for business workflows.',['Python','AI Automation','OpenAI','API Integration']],
    ['n8n Expert | Workflow Automation','Workflow automation using n8n and Make. CRM integration and AI automation.',['n8n','Make','CRM Integration']],
    ['AI Chatbot Developer | OpenAI','AI chatbot development, API integration and Python automation.',['OpenAI','Python','AI Chatbot']],
    ['Automation Developer | Make & Zapier','Business workflow automation. API integration with Make, Zapier and n8n.',['Make','Zapier','API Integration']],
    ['AI Automation | n8n Workflows','I create n8n workflow automation and AI chatbot integrations.',['n8n','AI Automation','AI Chatbot']],
    ['Python Developer | API Integration','Python automation and API integration with CRM tools.',['Python','API Integration','CRM Integration']],
    ['AI Automation Developer','AI automation, OpenAI API integration and workflow automation in Make.',['Make','OpenAI','Workflow Automation']]
  ];
  return records.map(([title,overview,skills],i)=>({url:`https://www.upwork.com/freelancers/~demo${i+1}`,title,overview,skills,kind:'demo',source:'Fictional demo data',capturedAt:new Date().toISOString()}));
}
