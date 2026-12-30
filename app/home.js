/* With a single tool there is nothing to choose, so open it. */
const tools = document.querySelectorAll('#tools a');
if (tools.length === 1) location.replace(tools[0].href);
