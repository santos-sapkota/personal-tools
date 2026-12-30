import { LinkRow } from '../shared/components/Rows';
import { Screen } from '../shared/components/Screen';
import { TOOLS } from './tools';

export const ToolList = () => (
  <Screen title="My tools">
    {TOOLS.map((tool) => (
      <LinkRow key={tool.path} href={`#/${tool.path}`} title={tool.name} note={tool.description} />
    ))}
  </Screen>
);
