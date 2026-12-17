// ConnectKit imports the Aave Account connector; this interface never enables it, so the package stays out of the bundle.
export const aaveAccountConnector = (): never => {
  throw new Error('Aave Account is not available in this interface');
};
