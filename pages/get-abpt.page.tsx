import { ReactElement } from 'react';
import { ContentContainer } from 'src/components/ContentContainer';
import { MainLayout } from 'src/layouts/MainLayout';
import { AbptTopPanel } from 'src/modules/abpt/AbptTopPanel';
import { GetAbptContent } from 'src/modules/abpt/GetAbptContent';

export default function GetAbpt() {
  return (
    <>
      <AbptTopPanel />
      <ContentContainer>
        <GetAbptContent />
      </ContentContainer>
    </>
  );
}

GetAbpt.getLayout = function getLayout(page: ReactElement) {
  return <MainLayout>{page}</MainLayout>;
};
