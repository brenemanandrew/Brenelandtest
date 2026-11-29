// stand-ins for the SteamVR plugin classes VaM ships (Valve.VR), for compile-checking the BreneFingers plugins only.
// Both GetSkeletalSummaryData shapes are here; a real SteamVR has one of them (hence ways B and C).
namespace Valve.VR
{
    public enum EVRInputError { None }
    public enum EVRSummaryType { FromAnimation, FromDevice }
    public struct VRSkeletalSummaryData_t { public float flFingerCurl0, flFingerCurl1, flFingerCurl2, flFingerCurl3, flFingerCurl4; }
    public class CVRInput
    {
        public EVRInputError GetActionHandle(string n, ref ulong h) { return EVRInputError.None; }
        public EVRInputError GetSkeletalSummaryData(ulong a, EVRSummaryType t, ref VRSkeletalSummaryData_t d) { return EVRInputError.None; }
        public EVRInputError GetSkeletalSummaryData(ulong a, ref VRSkeletalSummaryData_t d) { return EVRInputError.None; }
    }
    public class OpenVR { public static CVRInput Input; }
    public class SteamVR_Action_Skeleton { public float[] fingerCurls; public string GetShortName() { return ""; } }
    public static class SteamVR_Input { public static SteamVR_Action_Skeleton[] actionsSkeleton; }
}
