import { ReactElement } from 'react';
import { ContentContainer } from 'src/components/ContentContainer';
import { MainLayout } from 'src/layouts/MainLayout';
import { HelpContent } from 'src/modules/help/HelpContent';
import { HelpTopPanel } from 'src/modules/help/HelpTopPanel';

export default function Help() {
  return (
    <>
      <HelpTopPanel />
      <ContentContainer>
        <HelpContent />
      </ContentContainer>
    </>
  );
}

Help.getLayout = function getLayout(page: ReactElement) {
  return <MainLayout>{page}</MainLayout>;
};
