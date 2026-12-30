import type { ComponentType } from 'react';
import { MoneyTool } from '../tools/money/MoneyTool';
import { RentTool } from '../tools/rent/RentTool';

export interface Tool {
  /** The tool's address after "#/", such as "#/money". */
  path: string;
  name: string;
  description: string;
  /** Shows the tool. "place" is the rest of the address, such as ["people", "Hari"]. */
  Component: ComponentType<{ place: string[] }>;
}

/** Every tool in the app. Add new ones here. */
export const TOOLS: Tool[] = [
  {
    path: 'money',
    name: 'Money manager',
    description: 'Accounts, people and reports',
    Component: MoneyTool,
  },
  {
    path: 'rent',
    name: 'Rent manager',
    description: 'Monthly bills for each floor',
    Component: RentTool,
  },
];
