import { colors, radius } from '@cp0x/pi-ui/tokens';
import { styled, ToggleButton, ToggleButtonProps } from '@mui/material';
import React from 'react';

const CustomToggleButton = styled(ToggleButton)<ToggleButtonProps>({
  border: '0px',
  flex: 1,
  color: colors.muted,
  borderRadius: `${radius.control}px`,
  '&:hover': { backgroundColor: colors.menuHover, color: colors.ink2 },
  '.MuiTypography-root': { color: 'inherit' },

  '&.Mui-selected, &.Mui-selected:hover, &.Mui-selected.Mui-disabled': {
    color: colors.accent,
    backgroundColor: colors.accentBg,
    boxShadow: `inset 0 0 0 1px ${colors.accentBorder}`,
    zIndex: 100,
    height: '100%',
    display: 'flex',
    justifyContent: 'center',
    borderRadius: `${radius.control}px !important`,
  },
}) as typeof ToggleButton;

const CustomTxModalToggleButton = styled(ToggleButton)<ToggleButtonProps>({
  border: '0px',
  flex: 1,
  color: colors.muted,
  borderRadius: `${radius.control - 2}px`,
  '&:hover': { backgroundColor: colors.menuHover, color: colors.ink2 },

  '&.Mui-selected, &.Mui-selected:hover, &.Mui-disabled.Mui-selected': {
    color: colors.accent,
    backgroundColor: colors.accentBg,
    boxShadow: `inset 0 0 0 1px ${colors.accentBorder}`,
    opacity: 1,
  },

  '&.Mui-disabled:not(.Mui-selected)': {
    color: colors.muted,
    opacity: 0.55,
  },
}) as typeof ToggleButton;

export function StyledTxModalToggleButton(props: ToggleButtonProps) {
  return <CustomTxModalToggleButton {...props} />;
}

export default function StyledToggleButton(props: ToggleButtonProps) {
  return <CustomToggleButton {...props} />;
}
