// SPDX-License-Identifier: GPL-3.0-or-later
// Added to the first page of the RGB helper: opens the showcase helper, which waits for the colours.
import { state, openHelper } from './helper.mjs';
if (!(await state())?.helper) openHelper();
