import { Suspense } from "react";
import { GroupSkeleton, GroupView } from "@/components/group/group-view";

export default function GroupPage({ params }: PageProps<"/g/[groupId]">) {
  return (
    <Suspense fallback={<GroupSkeleton />}>
      {params.then(({ groupId }) => (
        <GroupView groupId={groupId} />
      ))}
    </Suspense>
  );
}
