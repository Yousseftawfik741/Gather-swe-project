describe('demo listing isolation', () => {
  const initialNodeEnv = process.env.NODE_ENV;
  const initialDemo = process.env.REACT_APP_ENABLE_DEMO_LISTINGS;
  afterEach(() => {
    process.env.NODE_ENV = initialNodeEnv;
    if (initialDemo === undefined) delete process.env.REACT_APP_ENABLE_DEMO_LISTINGS;
    else process.env.REACT_APP_ENABLE_DEMO_LISTINGS = initialDemo;
    jest.resetModules();
  });
  test('cannot enable bundled demo listings in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.REACT_APP_ENABLE_DEMO_LISTINGS = 'true';
    jest.resetModules();
    expect(require('./demoListings').demoListingsEnabled).toBe(false);
  });
  test('demo listings cannot be enabled even in tests', () => {
    process.env.NODE_ENV = 'test';
    process.env.REACT_APP_ENABLE_DEMO_LISTINGS = 'true';
    jest.resetModules();
    expect(require('./demoListings').demoListingsEnabled).toBe(false);
  });
});
