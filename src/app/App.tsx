import { ToastProvider } from '../shared/components/Toast';
import { ToolList } from './ToolList';
import { TOOLS } from './tools';
import { UpdateNotice } from './UpdateNotice';
import { usePlace } from './usePlace';

export function App() {
  const [path, ...place] = usePlace();
  // With a single tool there is nothing to choose, so open it.
  const onlyTool = TOOLS.length === 1 ? TOOLS[0] : undefined;
  const tool = TOOLS.find((tool) => tool.path === path) ?? onlyTool;

  return (
    <ToastProvider>
      {tool ? <tool.Component place={place} /> : <ToolList />}
      <UpdateNotice />
    </ToastProvider>
  );
}
